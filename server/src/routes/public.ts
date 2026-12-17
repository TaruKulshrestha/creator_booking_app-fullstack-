import { Router, type Request, type Response, type NextFunction } from 'express';
import { z } from 'zod';
import { DateTime } from 'luxon';
import { User } from '../models/User';
import { CallType, serializeCallType } from '../models/CallType';
import { getOrCreateAvailability, serializeAvailability } from '../models/Availability';
import { meetingUrlFor } from '../lib/meeting';
import { Types } from 'mongoose';
import { Booking } from '../models/Booking';
import { validate } from '../lib/validate';
import { conflict, notFound, badRequest } from '../lib/errors';
import { dateSchema, isValidTimeZone } from '../lib/time';
import { dayWindow, generateSlots, type BookingRules, type SlotRules } from '../lib/slots';
import { USERNAME_RE } from '../lib/usernames';
import { limiter } from '../middleware/rateLimit';
import { deliver, sendEmail } from '../lib/notify';
import { env } from '../config/env';

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Choose a call');
const tzParam = z
  .string()
  .optional()
  .refine((t) => !t || isValidTimeZone(t), 'Unknown time zone');

async function loadCreator(username: string) {
  const name = username.toLowerCase();
  if (!USERNAME_RE.test(name)) throw notFound('This page does not exist', 'CREATOR_NOT_FOUND');
  const creator = await User.findOne({ username: name, onboarded: true });
  if (!creator) throw notFound('This page does not exist', 'CREATOR_NOT_FOUND');
  return creator;
}

async function loadCallType(creatorId: string, callTypeId: string) {
  const ct = await CallType.findOne({ _id: callTypeId, creatorId, active: true });
  if (!ct) throw notFound('This call is no longer available', 'CALL_TYPE_NOT_FOUND');
  return ct;
}

async function rulesFor(
  creatorId: string,
  fallbackTz: string,
): Promise<SlotRules & { rules: BookingRules }> {
  const a = serializeAvailability(await getOrCreateAvailability(creatorId, fallbackTz));
  return { timezone: a.timezone, weekly: a.weekly, unavailable: a.unavailable, rules: a.rules };
}

/**
 * Requested and confirmed bookings block time. The range is widened by a day and a half on each
 * side so buffers and the per-day cap see every booking on the creator's calendar days.
 */
const PAD_MS = 36 * 3600_000;
const busyBetween = (creatorId: string, from: Date, to: Date) =>
  Booking.find({
    creatorId,
    status: { $in: ['requested', 'confirmed'] },
    startAt: { $lt: new Date(to.getTime() + PAD_MS) },
    endAt: { $gt: new Date(from.getTime() - PAD_MS) },
  })
    .select('startAt endAt')
    .lean();

/** Guest form settings the public page needs to build its form */
const bookingForm = (r: BookingRules) => ({
  requireCompany: r.requireCompany,
  requireNote: r.requireNote,
  noteMinLength: r.noteMinLength,
  autoAccept: r.autoAccept,
  cancelCutoffHours: r.cancelCutoffHours,
});

export function publicRouter({ ipLimits = true }: { ipLimits?: boolean } = {}) {
  const r = Router();
  const createLimit = ipLimits
    ? limiter({
        windowMs: 60 * 60_000,
        limit: 5,
        message: 'Too many booking requests. Please try again later.',
      })
    : (_req: Request, _res: Response, next: NextFunction) => next();

  r.get('/:username', async (req, res) => {
    const creator = await loadCreator(String(req.params.username));
    const [callTypes, rules] = await Promise.all([
      CallType.find({ creatorId: creator._id, active: true }).sort({ priceInr: 1, createdAt: 1 }),
      rulesFor(creator.id, creator.timezone),
    ]);
    res.json({
      creator: {
        name: creator.name,
        username: creator.username,
        bio: creator.bio ?? '',
        category: creator.category ?? '',
        avatarUrl: creator.avatarUrl || null,
        theme: { accent: creator.theme?.accent ?? '#4f46e5' },
        timezone: rules.timezone,
      },
      bookingForm: bookingForm(rules.rules),
      callTypes: callTypes
        .map(serializeCallType)
        .map(({ active: _a, createdAt: _c, ...rest }) => rest),
    });
  });

  /** Which of the next N days (in the visitor's time zone) have at least one free slot. */
  r.get(
    '/:username/days',
    validate({
      query: z.object({
        callTypeId: objectId,
        from: dateSchema.optional(),
        days: z.coerce.number().int().min(1).max(31).default(14),
        tz: tzParam,
      }),
    }),
    async (req, res) => {
      const q = res.locals.query as {
        callTypeId: string;
        from?: string;
        days: number;
        tz?: string;
      };
      const creator = await loadCreator(String(req.params.username));
      const ct = await loadCallType(creator.id, q.callTypeId);
      const rules = await rulesFor(creator.id, creator.timezone);
      const tz = q.tz ?? rules.timezone;
      const first = q.from ?? DateTime.now().setZone(tz).toISODate()!;
      const days = Array.from({ length: q.days }, (_, i) =>
        DateTime.fromISO(first, { zone: tz }).plus({ days: i }).toISODate()!,
      );
      const overall = {
        start: dayWindow(days[0], tz).start,
        end: dayWindow(days[days.length - 1], tz).end,
      };
      const busy = await busyBetween(creator.id, overall.start, overall.end);
      const now = new Date();
      const uncapped = { ...rules, rules: { ...rules.rules, maxCallsPerDay: null } };
      res.json({
        timezone: tz,
        days: days.map((date) => {
          const w = dayWindow(date, tz);
          const args = {
            durationMin: ct.durationMin,
            busy,
            now,
            windowStart: w.start,
            windowEnd: w.end,
          };
          const count = generateSlots({ rules, ...args }).length;
          // Free times exist but the daily cap is reached
          const fullyBooked =
            count === 0 &&
            rules.rules.maxCallsPerDay != null &&
            generateSlots({ rules: uncapped, ...args }).length > 0;
          return { date, available: count > 0, slots: count, fullyBooked };
        }),
      });
    },
  );

  r.get(
    '/:username/slots',
    validate({ query: z.object({ callTypeId: objectId, date: dateSchema, tz: tzParam }) }),
    async (req, res) => {
      const q = res.locals.query as { callTypeId: string; date: string; tz?: string };
      const creator = await loadCreator(String(req.params.username));
      const ct = await loadCallType(creator.id, q.callTypeId);
      const rules = await rulesFor(creator.id, creator.timezone);
      const w = dayWindow(q.date, q.tz ?? rules.timezone);
      const busy = await busyBetween(creator.id, w.start, w.end);
      const slots = generateSlots({
        rules,
        durationMin: ct.durationMin,
        busy,
        now: new Date(),
        windowStart: w.start,
        windowEnd: w.end,
      });
      res.json(slots);
    },
  );

  r.post(
    '/:username/bookings',
    createLimit,
    validate({
      body: z.object({
        callTypeId: objectId,
        startAt: z.iso.datetime({ offset: true, error: 'Choose a time' }),
        guest: z.object({
          name: z
            .string()
            .trim()
            .min(2, 'Enter your name')
            .max(80, 'Name must be 80 characters or less'),
          email: z.string().trim().toLowerCase().pipe(z.email('Enter a valid email address')),
          company: z.string().trim().max(80, 'Company must be 80 characters or less').default(''),
          note: z.string().trim().max(500, 'Keep it under 500 characters').default(''),
        }),
      }),
    }),
    async (req, res) => {
      const creator = await loadCreator(String(req.params.username));
      const ct = await loadCallType(creator.id, req.body.callTypeId);
      const rules = await rulesFor(creator.id, creator.timezone);
      const startAt = new Date(req.body.startAt);
      const endAt = new Date(startAt.getTime() + ct.durationMin * 60_000);
      const r = rules.rules;

      // Guest form rules set by the creator
      const g = req.body.guest as { name: string; email: string; company: string; note: string };
      const fields: Record<string, string> = {};
      if (r.requireCompany && !g.company) fields['guest.company'] = 'Enter your company name';
      if (r.requireNote && !g.note) fields['guest.note'] = 'Add a short note';
      else if (r.requireNote && g.note.length < r.noteMinLength)
        fields['guest.note'] = `Tell them a bit more (at least ${r.noteMinLength} characters)`;
      if (Object.keys(fields).length) {
        throw badRequest('VALIDATION_ERROR', Object.values(fields)[0], { fields });
      }

      const taken = () => conflict('SLOT_TAKEN', 'That time was just booked, please pick another');
      const isSlot = (busy: { startAt: Date; endAt: Date }[], rulesToUse: SlotRules) =>
        generateSlots({
          rules: rulesToUse,
          durationMin: ct.durationMin,
          busy,
          now: new Date(),
          windowStart: startAt,
          windowEnd: new Date(startAt.getTime() + 60_000),
        }).some((s) => s.startAt.getTime() === startAt.getTime());

      // Not a slot even on an empty calendar: outside hours, notice or window
      if (!isSlot([], rules)) {
        throw badRequest(
          'OUTSIDE_BOOKING_RULES',
          `That time isn't available. Bookings open ${r.minNoticeHours} hour${r.minNoticeHours === 1 ? '' : 's'} to ${r.bookingWindowDays} days ahead, within the creator's hours.`,
        );
      }
      // A slot, but taken by another booking, its buffers or the daily cap
      if (!isSlot(await busyBetween(creator.id, startAt, endAt), rules)) throw taken();

      const id = new Types.ObjectId();
      const confirmed = r.autoAccept;
      const booking = await Booking.create({
        _id: id,
        creatorId: creator._id,
        callTypeId: ct._id,
        title: ct.title,
        guest: req.body.guest,
        startAt,
        endAt,
        durationMin: ct.durationMin,
        priceInr: ct.priceInr,
        mode: ct.mode,
        status: confirmed ? 'confirmed' : 'requested',
        meetingUrl: confirmed ? meetingUrlFor(id.toString()) : '',
        history: [
          { status: 'requested', at: new Date(), note: '' },
          ...(confirmed ? [{ status: 'confirmed', at: new Date(), note: 'Auto-accepted' }] : []),
        ],
      });

      // Two simultaneous requests for one slot: the earlier insert wins
      const rival = await Booking.findOne({
        _id: { $lt: booking._id },
        creatorId: creator._id,
        status: { $in: ['requested', 'confirmed'] },
        startAt: { $lt: endAt },
        endAt: { $gt: startAt },
      }).select('_id');
      if (rival) {
        await booking.deleteOne();
        throw taken();
      }

      const when = DateTime.fromJSDate(startAt)
        .setZone(rules.timezone)
        .toFormat("ccc, d LLL 'at' h:mm a");
      if (creator.email) {
        const text = confirmed
          ? `${g.name}${g.company ? ` (${g.company})` : ''} booked "${ct.title}" on ${when}. It was auto-accepted.\n\n"${g.note}"\n\nSee your calls: ${env.CLIENT_URL}/dashboard/bookings?tab=upcoming`
          : `${g.name}${g.company ? ` (${g.company})` : ''} requested "${ct.title}" on ${when}.\n\n"${g.note}"\n\nAccept or decline: ${env.CLIENT_URL}/dashboard/bookings?tab=requests`;
        deliver(
          sendEmail(
            creator.email,
            confirmed ? `New call booked by ${g.name}` : `New booking request from ${g.name}`,
            `<p>${text.replace(/\n/g, '<br>')}</p>`,
            text,
          ),
        );
      }

      res.status(201).json({
        booking: {
          id: booking.id,
          title: booking.title,
          startAt: booking.startAt,
          endAt: booking.endAt,
          durationMin: booking.durationMin,
          priceInr: booking.priceInr,
          mode: booking.mode,
          status: booking.status,
          guestEmail: booking.guest!.email,
          creatorName: creator.name,
        },
      });
    },
  );

  return r;
}
