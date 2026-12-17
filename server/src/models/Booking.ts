import { Schema, model, Types, type InferSchemaType, type HydratedDocument } from 'mongoose';

export const BOOKING_STATUSES = [
  'requested',
  'confirmed',
  'declined',
  'cancelled',
  'completed',
] as const;
export type BookingStatus = (typeof BOOKING_STATUSES)[number];

export const DECLINE_REASONS = ['not_available', 'not_a_fit', 'price_too_low', 'other'] as const;

const bookingSchema = new Schema(
  {
    creatorId: { type: Types.ObjectId, ref: 'User', required: true },
    callTypeId: { type: Types.ObjectId, ref: 'CallType' },
    title: { type: String, required: true },
    guest: {
      name: { type: String, required: true },
      email: { type: String, required: true },
      company: { type: String, default: '' },
      note: { type: String, default: '' },
    },
    startAt: { type: Date, required: true },
    endAt: { type: Date, required: true },
    durationMin: { type: Number, required: true },
    priceInr: { type: Number, required: true },
    mode: { type: String, enum: ['video', 'voice'], required: true },
    status: { type: String, enum: BOOKING_STATUSES, default: 'requested' },
    declineReason: { type: String, enum: [...DECLINE_REASONS, null], default: null },
    declineNote: { type: String, default: '' },
    declinedAt: { type: Date, default: null },
    cancelReason: { type: String, default: '' },
    cancelledBy: { type: String, enum: ['creator', 'guest', null], default: null },
    meetingUrl: { type: String, default: '' },
    /** SHA-256 of the guest's private status link token; the token itself is never stored */
    statusTokenHash: { type: String, default: null, select: false },
    history: [{ _id: false, status: String, at: Date, note: String }],
  },
  { timestamps: true },
);

bookingSchema.index({ creatorId: 1, startAt: 1 });
bookingSchema.index({ creatorId: 1, status: 1, startAt: 1 });

export type BookingDoc = HydratedDocument<InferSchemaType<typeof bookingSchema>>;
export const Booking = model('Booking', bookingSchema);

/**
 * What the creator sees. `expired` requests (start time passed, never answered) and `ended`
 * confirmed calls (end time passed, not marked completed) are derived, not stored.
 */
export function displayStatus(
  b: Pick<BookingDoc, 'status' | 'startAt' | 'endAt'>,
  now = new Date(),
) {
  if (b.status === 'requested' && b.startAt <= now) return 'expired';
  if (b.status === 'confirmed' && b.endAt <= now) return 'ended';
  return b.status as BookingStatus;
}

export function serializeBooking(b: BookingDoc, now = new Date()) {
  return {
    id: b._id.toString(),
    callTypeId: b.callTypeId?.toString() ?? null,
    title: b.title,
    guest: {
      name: b.guest!.name,
      email: b.guest!.email,
      company: b.guest!.company ?? '',
      note: b.guest!.note ?? '',
    },
    startAt: b.startAt,
    endAt: b.endAt,
    durationMin: b.durationMin,
    priceInr: b.priceInr,
    mode: b.mode as 'video' | 'voice',
    status: b.status as BookingStatus,
    displayStatus: displayStatus(b, now),
    declineReason: b.declineReason ?? null,
    declineNote: b.declineNote ?? '',
    cancelReason: b.cancelReason ?? '',
    cancelledBy: (b.cancelledBy ?? null) as 'creator' | 'guest' | null,
    meetingUrl: b.meetingUrl || null,
    history: (b.history ?? []).map((h) => ({ status: h.status, at: h.at, note: h.note ?? '' })),
    createdAt: b.createdAt,
  };
}
export type BookingDTO = ReturnType<typeof serializeBooking>;
