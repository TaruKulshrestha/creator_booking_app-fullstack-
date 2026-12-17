import { Schema, model, Types, type InferSchemaType, type HydratedDocument } from 'mongoose';

const callTypeSchema = new Schema(
  {
    creatorId: { type: Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, trim: true, default: '' },
    durationMin: { type: Number, required: true },
    priceInr: { type: Number, required: true, min: 0 },
    mode: { type: String, enum: ['video', 'voice'], default: 'video' },
    active: { type: Boolean, default: true },
  },
  { timestamps: true },
);

export type CallTypeDoc = HydratedDocument<InferSchemaType<typeof callTypeSchema>>;
export const CallType = model('CallType', callTypeSchema);

export function serializeCallType(c: CallTypeDoc) {
  return {
    id: c._id.toString(),
    title: c.title,
    description: c.description ?? '',
    durationMin: c.durationMin,
    priceInr: c.priceInr,
    mode: c.mode as 'video' | 'voice',
    active: c.active,
    createdAt: c.createdAt,
  };
}
