import { Router, type Request, type Response, type NextFunction } from 'express';
import { z } from 'zod';
import { DateTime } from 'luxon';
import { User } from '../models/User';
import { CallType, serializeCallType } from '../models/CallType';
import { getOrCreateAvailability, serializeAvailability } from '../models/Availability';
import { Booking } from '../models/Booking';
import { validate } from '../lib/validate';
import { conflict, notFound, badRequest } from '../lib/errors';
import { dateSchema, isValidTimeZone } from '../lib/time';
import { HORIZON_DAYS, dayWindow, generateSlots, type SlotRules } from '../lib/slots';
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

async function rulesFor(creatorId: string, fallbackTz: string): Promise<SlotRules> {
  const a = serializeAvailability(await getOrCreateAvailability(creatorId, fallbackTz));
  return {
    timezone: a.timezone,
    minNoticeHours: a.minNoticeHours,
    weekly: a.weekly,
    unavailable: a.unavailable,
  };
}

/** Requested and confirmed bookings block time. */
const busyBetween = (creatorId: string, from: Date, to: Date) =>
  Booking.find({
    creatorId,
    status: { $in: ['requested', 'confirmed'] },
    startAt: { $lt: to },
    endAt: { $gt: from },
  })
    .select('startAt endAt')
    .lean();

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
      res.json({
        timezone: tz,
        days: days.map((date) => {
          const w = dayWindow(date, tz);
          const count = generateSlots({
            rules,
            durationMin: ct.durationMin,
            busy,
            now,
            windowStart: w.start,
            windowEnd: w.end,
          }).length;
          return { date, available: count > 0, slots: count };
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
          note: z
            .string()
            .trim()
            .min(20, 'Tell them a bit more (at least 20 characters)')
            .max(500, 'Keep it under 500 characters'),
        }),
      }),
    }),
    async (req, res) => {
      const creator = await loadCreator(String(req.params.username));
      const ct = await loadCallType(creator.id, req.body.callTypeId);
      const rules = await rulesFor(creator.id, creator.timezone);
      const startAt = new Date(req.body.startAt);
      const endAt = new Date(startAt.getTime() + ct.durationMin * 60_000);
      if (startAt.getTime() > Date.now() + HORIZON_DAYS * 86400_000) {
        throw badRequest('OUT_OF_RANGE', `You can book up to ${HORIZON_DAYS} days ahead`);
      }

      const taken = () => conflict('SLOT_TAKEN', 'That time was just booked, please pick another');

      // Re-check the slot against current availability and bookings
      const busy = await busyBetween(creator.id, startAt, endAt);
      const valid = generateSlots({
        rules,
        durationMin: ct.durationMin,
        busy,
        now: new Date(),
        windowStart: startAt,
        windowEnd: new Date(startAt.getTime() + 60_000),
      }).some((s) => s.startAt.getTime() === startAt.getTime());
      if (!valid) throw taken();

      const booking = await Booking.create({
        creatorId: creator._id,
        callTypeId: ct._id,
        title: ct.title,
        guest: req.body.guest,
        startAt,
        endAt,
        durationMin: ct.durationMin,
        priceInr: ct.priceInr,
        mode: ct.mode,
        status: 'requested',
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

      if (creator.email) {
        const g = req.body.guest;
        const text = `${g.name}${g.company ? ` (${g.company})` : ''} requested "${ct.title}" on ${DateTime.fromJSDate(startAt).setZone(rules.timezone).toFormat("ccc, d LLL 'at' h:mm a")}.\n\n"${g.note}"\n\nAccept or decline: ${env.CLIENT_URL}/dashboard/bookings?tab=requests`;
        deliver(
          sendEmail(
            creator.email,
            `New booking request from ${g.name}`,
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
