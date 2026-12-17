import { Router } from 'express';
import { z } from 'zod';
import { DateTime } from 'luxon';
import { Booking, DECLINE_REASONS, serializeBooking, type BookingDoc } from '../models/Booking';
import { CallType } from '../models/CallType';
import { User } from '../models/User';
import { requireAuth } from '../middleware/auth';
import { validate } from '../lib/validate';
import { conflict, forbidden, notFound } from '../lib/errors';
import { dateSchema } from '../lib/time';
import { dayWindow } from '../lib/slots';
import { meetingUrlFor } from '../lib/meeting';
import { deliver, sendEmail } from '../lib/notify';

export const PAGE_SIZE = 20;
export const UNDO_WINDOW_MS = 10_000;
/** Requests that expired within this window still show (with an "Expired" label) in the Requests tab. */
const RECENTLY_EXPIRED_MS = 24 * 60 * 60 * 1000;

export const DECLINE_LABEL: Record<string, string> = {
  not_available: "I'm not available at this time",
  not_a_fit: 'Not a good fit',
  price_too_low: 'Price is too low',
  other: 'Other',
};

async function ownBooking(id: string, userId: string) {
  const b = await Booking.findById(id);
  if (!b) throw notFound('Booking not found');
  if (b.creatorId.toString() !== userId) throw forbidden();
  return b;
}

const invalid = (from: string, action: string) =>
  conflict('INVALID_TRANSITION', `A ${from} booking can't be ${action}`);

function pushHistory(b: BookingDoc, status: string, note = '') {
  b.history.push({ status, at: new Date(), note });
}

async function notifyGuest(b: BookingDoc, subject: string, text: string) {
  const creator = await User.findById(b.creatorId).select('name');
  const body = `Hi ${b.guest!.name},\n\n${text}\n\n${creator?.name ?? 'Your host'} via Slotly`;
  deliver(sendEmail(b.guest!.email, subject, `<p>${body.replace(/\n/g, '<br>')}</p>`, body));
}

export function bookingsRouter() {
  const r = Router();
  r.use(requireAuth);

  r.get(
    '/',
    validate({
      query: z.object({
        tab: z.enum(['requests', 'upcoming', 'past']).default('requests'),
        page: z.coerce.number().int().min(1).default(1),
      }),
    }),
    async (req, res) => {
      const { tab, page } = res.locals.query as {
        tab: 'requests' | 'upcoming' | 'past';
        page: number;
      };
      const now = new Date();
      const base = { creatorId: req.userId };
      let filter: Record<string, unknown>;
      let sort: Record<string, 1 | -1> = { startAt: 1 };
      let paginate = false;

      if (tab === 'requests') {
        filter = {
          ...base,
          status: 'requested',
          startAt: { $gt: new Date(now.getTime() - RECENTLY_EXPIRED_MS) },
        };
      } else if (tab === 'upcoming') {
        filter = { ...base, status: 'confirmed', endAt: { $gt: now } };
      } else {
        filter = {
          ...base,
          $or: [
            { status: { $in: ['completed', 'declined', 'cancelled'] } },
            { status: 'requested', startAt: { $lte: now } },
            { status: 'confirmed', endAt: { $lte: now } },
          ],
        };
        sort = { startAt: -1 };
        paginate = true;
      }

      const query = Booking.find(filter).sort(sort);
      if (paginate) query.skip((page - 1) * PAGE_SIZE).limit(PAGE_SIZE + 1);
      else query.limit(200);
      const docs = await query;
      const hasMore = paginate && docs.length > PAGE_SIZE;
      const items = (hasMore ? docs.slice(0, PAGE_SIZE) : docs).map((b) =>
        serializeBooking(b, now),
      );
      res.json({ items, page, hasMore });
    },
  );

  r.get('/summary', async (req, res) => {
    const now = new Date();
    const user = await User.findById(req.userId).select('timezone');
    const tz = user?.timezone || 'Asia/Kolkata';
    const monthStart = DateTime.now().setZone(tz).startOf('month').toJSDate();
    const monthEnd = DateTime.now().setZone(tz).endOf('month').toJSDate();
    const weekAhead = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
    const base = { creatorId: req.userId };

    const [pending, upcoming, upcomingWeek, totalCalls, earnings, callTypes] = await Promise.all([
      Booking.countDocuments({ ...base, status: 'requested', startAt: { $gt: now } }),
      Booking.countDocuments({ ...base, status: 'confirmed', endAt: { $gt: now } }),
      Booking.countDocuments({
        ...base,
        status: 'confirmed',
        endAt: { $gt: now },
        startAt: { $lte: weekAhead },
      }),
      Booking.countDocuments({ ...base, status: { $in: ['confirmed', 'completed'] } }),
      Booking.aggregate<{ total: number }>([
        {
          $match: {
            creatorId: user!._id,
            status: { $in: ['confirmed', 'completed'] },
            startAt: { $gte: monthStart, $lte: monthEnd },
          },
        },
        { $group: { _id: null, total: { $sum: '$priceInr' } } },
      ]),
      CallType.countDocuments(base),
    ]);

    res.json({
      pending,
      upcoming,
      upcomingWeek,
      totalCalls,
      earningsThisMonth: earnings[0]?.total ?? 0,
      callTypes,
    });
  });

  /** Next confirmed call starting within 15 minutes, or one in progress. */
  r.get('/next', async (req, res) => {
    const now = new Date();
    const b = await Booking.findOne({
      creatorId: req.userId,
      status: 'confirmed',
      startAt: { $lte: new Date(now.getTime() + 15 * 60_000) },
      endAt: { $gt: now },
    }).sort({ startAt: 1 });
    res.json({ booking: b ? serializeBooking(b, now) : null, serverTime: now });
  });

  /** Cancel every confirmed future call, or only those on one day (creator's time zone). */
  r.post(
    '/cancel-all',
    validate({
      body: z.object({
        date: dateSchema.optional(),
        reason: z
          .string()
          .trim()
          .min(1, 'Add a reason')
          .max(500, 'Reason must be 500 characters or less'),
      }),
    }),
    async (req, res) => {
      const { date, reason } = req.body as { date?: string; reason: string };
      const now = new Date();
      const filter: Record<string, unknown> = {
        creatorId: req.userId,
        status: 'confirmed',
        startAt: { $gt: now },
      };
      if (date) {
        const user = await User.findById(req.userId).select('timezone');
        const w = dayWindow(date, user?.timezone || 'Asia/Kolkata');
        filter.startAt = { $gt: new Date(Math.max(now.getTime(), w.start.getTime())), $lt: w.end };
      }
      const targets = await Booking.find(filter).select('_id');
      const ids = targets.map((t) => t._id);
      // Conditional on status so a call accepted or changed meanwhile is never touched twice
      const result = await Booking.updateMany(
        { _id: { $in: ids }, status: 'confirmed' },
        {
          $set: { status: 'cancelled', cancelReason: reason, cancelledBy: 'creator' },
          $push: { history: { status: 'cancelled', at: now, note: reason } },
        },
      );
      const cancelled = await Booking.find({ _id: { $in: ids }, status: 'cancelled' });
      for (const b of cancelled) {
        void notifyGuest(
          b,
          `Your call "${b.title}" was cancelled`,
          `Your call was cancelled. Reason: ${reason}`,
        );
      }
      res.json({ cancelled: result.modifiedCount });
    },
  );

  r.get('/:id', async (req, res) => {
    const b = await ownBooking(String(req.params.id), req.userId!);
    res.json({ booking: serializeBooking(b) });
  });

  r.post('/:id/accept', async (req, res) => {
    const b = await ownBooking(String(req.params.id), req.userId!);
    if (b.status !== 'requested') throw invalid(b.status, 'accepted');
    if (b.startAt <= new Date()) throw conflict('REQUEST_EXPIRED', 'This request has expired');
    const clash = await Booking.exists({
      _id: { $ne: b._id },
      creatorId: b.creatorId,
      status: 'confirmed',
      startAt: { $lt: b.endAt },
      endAt: { $gt: b.startAt },
    });
    if (clash) throw conflict('SLOT_CLASH', 'You already have a call at this time');

    // Conditional update so two concurrent accepts can't both win
    const updated = await Booking.findOneAndUpdate(
      { _id: b._id, status: 'requested' },
      {
        $set: { status: 'confirmed', meetingUrl: meetingUrlFor(b.id) },
        $push: { history: { status: 'confirmed', at: new Date(), note: '' } },
      },
      { returnDocument: 'after' },
    );
    if (!updated) throw invalid('changed', 'accepted');
    void notifyGuest(
      updated,
      `Your call "${updated.title}" is confirmed`,
      `Your call is confirmed. Join here when it's time: ${updated.meetingUrl}`,
    );
    res.json({ booking: serializeBooking(updated) });
  });

  r.post(
    '/:id/decline',
    validate({
      body: z.object({
        reason: z.enum(DECLINE_REASONS, { error: 'Choose a reason' }),
        note: z.string().trim().max(500, 'Message must be 500 characters or less').default(''),
      }),
    }),
    async (req, res) => {
      const b = await ownBooking(String(req.params.id), req.userId!);
      if (b.status !== 'requested') throw invalid(b.status, 'declined');
      b.status = 'declined';
      b.declineReason = req.body.reason;
      b.declineNote = req.body.note;
      b.declinedAt = new Date();
      pushHistory(b, 'declined', DECLINE_LABEL[req.body.reason]);
      await b.save();
      res.json({ booking: serializeBooking(b) });

      // Give the creator the undo window before telling the guest
      setTimeout(async () => {
        const fresh = await Booking.findById(b._id).catch(() => null);
        if (fresh?.status === 'declined') {
          void notifyGuest(
            fresh,
            `Update on your "${fresh.title}" request`,
            `Unfortunately this request was declined (${DECLINE_LABEL[fresh.declineReason ?? 'other']}).${fresh.declineNote ? `\n\nMessage: ${fresh.declineNote}` : ''}`,
          );
        }
      }, UNDO_WINDOW_MS).unref();
    },
  );

  r.post('/:id/undo-decline', async (req, res) => {
    const b = await ownBooking(String(req.params.id), req.userId!);
    if (b.status !== 'declined') throw invalid(b.status, 'restored');
    if (!b.declinedAt || Date.now() - b.declinedAt.getTime() > UNDO_WINDOW_MS) {
      throw conflict('UNDO_EXPIRED', 'Too late to undo this decline');
    }
    b.status = 'requested';
    b.declineReason = null;
    b.declineNote = '';
    b.declinedAt = null;
    pushHistory(b, 'requested', 'Decline undone');
    await b.save();
    res.json({ booking: serializeBooking(b) });
  });

  r.post(
    '/:id/cancel',
    validate({ body: z.object({ reason: z.string().trim().min(1, 'Add a reason').max(500) }) }),
    async (req, res) => {
      const b = await ownBooking(String(req.params.id), req.userId!);
      if (b.status !== 'confirmed') throw invalid(b.status, 'cancelled');
      if (b.endAt <= new Date()) throw conflict('CALL_ENDED', 'This call has already ended');
      b.status = 'cancelled';
      b.cancelReason = req.body.reason;
      b.cancelledBy = 'creator';
      pushHistory(b, 'cancelled', req.body.reason);
      await b.save();
      void notifyGuest(
        b,
        `Your call "${b.title}" was cancelled`,
        `Your call was cancelled. Reason: ${req.body.reason}`,
      );
      res.json({ booking: serializeBooking(b) });
    },
  );

  r.post('/:id/complete', async (req, res) => {
    const b = await ownBooking(String(req.params.id), req.userId!);
    if (b.status !== 'confirmed') throw invalid(b.status, 'completed');
    if (b.endAt > new Date())
      throw conflict('NOT_ENDED', 'You can mark the call completed after it ends');
    b.status = 'completed';
    pushHistory(b, 'completed');
    await b.save();
    res.json({ booking: serializeBooking(b) });
  });

  return r;
}
