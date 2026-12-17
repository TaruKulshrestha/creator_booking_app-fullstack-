import { Router } from 'express';
import { z } from 'zod';
import {
  Availability,
  getOrCreateAvailability,
  serializeAvailability,
} from '../models/Availability';
import { User } from '../models/User';
import { requireAuth } from '../middleware/auth';
import { validate } from '../lib/validate';
import { HHMM_RE, dateSchema, timezoneSchema, toMinutes } from '../lib/time';
import { CallType } from '../models/CallType';
import { badRequest } from '../lib/errors';
import { longestRangeMin } from '../lib/slots';

export const RULE_OPTIONS = {
  minNoticeHours: [0, 1, 2, 4, 12, 24, 48],
  bookingWindowDays: [7, 14, 30, 60, 90],
  bufferMin: [0, 5, 10, 15, 30],
  slotIntervalMin: [15, 30, 60],
  cancelCutoffHours: [1, 2, 6, 12, 24, 48],
} as const;

const oneOf = (options: readonly number[], message: string) =>
  z.number({ error: message }).refine((n) => options.includes(n), message);

export const rulesSchema = z
  .object({
    minNoticeHours: oneOf(RULE_OPTIONS.minNoticeHours, 'Choose a minimum notice option'),
    bookingWindowDays: oneOf(RULE_OPTIONS.bookingWindowDays, 'Choose a booking window option'),
    bufferBeforeMin: oneOf(RULE_OPTIONS.bufferMin, 'Choose a buffer option'),
    bufferAfterMin: oneOf(RULE_OPTIONS.bufferMin, 'Choose a buffer option'),
    maxCallsPerDay: z
      .number({ error: 'Enter a number from 1 to 20' })
      .int('Enter a whole number')
      .min(1, 'Enter a number from 1 to 20')
      .max(20, 'Enter a number from 1 to 20')
      .nullable(),
    slotIntervalMin: oneOf(RULE_OPTIONS.slotIntervalMin, 'Choose a slot interval').nullable(),
    autoAccept: z.boolean(),
    cancelCutoffHours: oneOf(RULE_OPTIONS.cancelCutoffHours, 'Choose a cancellation cutoff'),
    requireCompany: z.boolean(),
    requireNote: z.boolean(),
    noteMinLength: z
      .number({ error: 'Enter a number from 0 to 200' })
      .int('Enter a whole number')
      .min(0, 'Enter a number from 0 to 200')
      .max(200, 'Enter a number from 0 to 200'),
  })
  .refine((r) => r.minNoticeHours < r.bookingWindowDays * 24, {
    path: ['minNoticeHours'],
    message: 'Minimum notice must be shorter than the booking window',
  });

const range = z.object({
  start: z.string().regex(HHMM_RE, 'Use HH:mm'),
  end: z.string().regex(HHMM_RE, 'Use HH:mm'),
});

const daySchema = z
  .object({
    day: z.number().int().min(0).max(6),
    enabled: z.boolean(),
    slots: z.array(range).max(12),
  })
  .superRefine((d, ctx) => {
    const sorted = d.slots
      .map((s, i) => ({ ...s, i, a: toMinutes(s.start), b: toMinutes(s.end) }))
      .sort((x, y) => x.a - y.a);
    for (const s of sorted) {
      if (s.b <= s.a)
        ctx.addIssue({
          code: 'custom',
          path: ['slots', s.i, 'end'],
          message: 'End time must be after start time',
        });
    }
    for (let k = 1; k < sorted.length; k++) {
      if (
        sorted[k].a < sorted[k - 1].b &&
        sorted[k].b > sorted[k].a &&
        sorted[k - 1].b > sorted[k - 1].a
      ) {
        ctx.addIssue({
          code: 'custom',
          path: ['slots', sorted[k].i, 'start'],
          message: 'Time ranges overlap',
        });
      }
    }
  });

export const availabilitySchema = z.object({
  timezone: timezoneSchema,
  rules: rulesSchema,
  weekly: z
    .array(daySchema)
    .length(7, 'Provide all 7 days')
    .refine((w) => new Set(w.map((d) => d.day)).size === 7, 'Each day must appear once'),
  unavailable: z
    .array(
      z
        .object({
          id: z.string().optional(),
          from: dateSchema,
          to: dateSchema,
          reason: z.string().trim().max(60, 'Reason must be 60 characters or less').default(''),
        })
        .refine((u) => u.from <= u.to, {
          path: ['to'],
          message: 'End date must be on or after the start date',
        }),
    )
    .max(100),
});

export function availabilityRouter() {
  const r = Router();
  r.use(requireAuth);

  r.get('/', async (req, res) => {
    const user = await User.findById(req.userId).select('timezone');
    const a = await getOrCreateAvailability(req.userId!, user?.timezone);
    res.json({ availability: serializeAvailability(a) });
  });

  r.put('/', validate({ body: availabilitySchema }), async (req, res) => {
    const body = req.body as z.infer<typeof availabilitySchema>;

    // Every active call type, plus buffers, must fit inside at least one weekly range
    const longest = longestRangeMin(body.weekly);
    const buffers = body.rules.bufferBeforeMin + body.rules.bufferAfterMin;
    const types = await CallType.find({ creatorId: req.userId, active: true }).select(
      'title durationMin',
    );
    const tooLong = types
      .filter((t) => t.durationMin + buffers > longest)
      .sort((a, b) => b.durationMin - a.durationMin)[0];
    if (tooLong && body.weekly.some((d) => d.enabled)) {
      const message = `"${tooLong.title}" (${tooLong.durationMin} min) plus ${buffers} min of buffers doesn't fit in any of your weekly hours`;
      throw badRequest('VALIDATION_ERROR', message, {
        fields: { [buffers > 0 ? 'rules.bufferAfterMin' : 'weekly']: message },
      });
    }

    await getOrCreateAvailability(req.userId!);
    const a = await Availability.findOneAndUpdate(
      { creatorId: req.userId },
      {
        $set: {
          timezone: body.timezone,
          rules: body.rules,
          weekly: [...body.weekly]
            .sort((x, y) => x.day - y.day)
            .map((d) => ({
              ...d,
              slots: [...d.slots].sort((x, y) => toMinutes(x.start) - toMinutes(y.start)),
            })),
          unavailable: body.unavailable.map((u) => ({
            ...(u.id && /^[a-f\d]{24}$/i.test(u.id) ? { _id: u.id } : {}),
            from: u.from,
            to: u.to,
            reason: u.reason,
          })),
        },
      },
      { returnDocument: 'after' },
    );
    // The creator's display time zone follows their availability time zone
    await User.updateOne({ _id: req.userId }, { $set: { timezone: body.timezone } });
    res.json({ availability: serializeAvailability(a!) });
  });

  return r;
}
