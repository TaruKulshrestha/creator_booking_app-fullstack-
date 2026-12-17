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

export const MIN_NOTICE_OPTIONS = [1, 2, 4, 12, 24] as const;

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
  minNoticeHours: z
    .number()
    .refine(
      (n) => (MIN_NOTICE_OPTIONS as readonly number[]).includes(n),
      'Choose a minimum notice option',
    ),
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
    await getOrCreateAvailability(req.userId!);
    const a = await Availability.findOneAndUpdate(
      { creatorId: req.userId },
      {
        $set: {
          timezone: body.timezone,
          minNoticeHours: body.minNoticeHours,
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
