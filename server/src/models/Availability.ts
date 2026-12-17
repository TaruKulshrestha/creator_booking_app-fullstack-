import { Schema, model, Types, type InferSchemaType, type HydratedDocument } from 'mongoose';

const rangeSchema = new Schema({ start: String, end: String }, { _id: false });

const availabilitySchema = new Schema(
  {
    creatorId: { type: Types.ObjectId, ref: 'User', required: true, unique: true },
    timezone: { type: String, default: 'Asia/Kolkata' },
    minNoticeHours: { type: Number, default: 4 },
    /** day: 0 = Monday … 6 = Sunday */
    weekly: [{ _id: false, day: Number, enabled: Boolean, slots: [rangeSchema] }],
    unavailable: [{ from: String, to: String, reason: { type: String, default: '' } }],
  },
  { timestamps: true },
);

export type AvailabilityDoc = HydratedDocument<InferSchemaType<typeof availabilitySchema>>;
export const Availability = model('Availability', availabilitySchema);

export function defaultWeekly() {
  return Array.from({ length: 7 }, (_, day) => ({
    day,
    enabled: day < 5,
    slots:
      day < 5
        ? [
            { start: '10:00', end: '13:00' },
            { start: '14:00', end: '18:00' },
          ]
        : [],
  }));
}

/** One per creator, created with defaults (Mon–Fri, 10:00–13:00 and 14:00–18:00) on first read. */
export async function getOrCreateAvailability(
  creatorId: Types.ObjectId | string,
  timezone = 'Asia/Kolkata',
) {
  const existing = await Availability.findOne({ creatorId });
  if (existing) return existing;
  try {
    return await Availability.create({
      creatorId,
      timezone,
      minNoticeHours: 4,
      weekly: defaultWeekly(),
      unavailable: [],
    });
  } catch (err: any) {
    if (err?.code === 11000) return (await Availability.findOne({ creatorId }))!;
    throw err;
  }
}

export function serializeAvailability(a: AvailabilityDoc) {
  const weekly = [...a.weekly].sort((x, y) => (x.day ?? 0) - (y.day ?? 0));
  return {
    timezone: a.timezone,
    minNoticeHours: a.minNoticeHours,
    weekly: weekly.map((d) => ({
      day: d.day!,
      enabled: !!d.enabled,
      slots: d.slots.map((s) => ({ start: s.start!, end: s.end! })),
    })),
    unavailable: a.unavailable
      .map((u) => ({ id: u._id.toString(), from: u.from!, to: u.to!, reason: u.reason ?? '' }))
      .sort((x, y) => x.from.localeCompare(y.from)),
  };
}
