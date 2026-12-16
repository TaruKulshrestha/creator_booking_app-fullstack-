import { Schema, model, type InferSchemaType, type HydratedDocument } from 'mongoose';

export const CATEGORIES = [
  'Content creator',
  'Coach',
  'Consultant',
  'Designer',
  'Developer',
  'Other',
] as const;

export const ACCENTS = ['#4f46e5', '#0f172a', '#059669', '#e11d48', '#d97706'] as const;

const userSchema = new Schema(
  {
    email: { type: String, lowercase: true, trim: true, unique: true, sparse: true },
    phone: { type: String, trim: true, unique: true, sparse: true },
    passwordHash: { type: String, select: false },
    name: { type: String, trim: true, default: '' },
    username: { type: String, lowercase: true, trim: true, unique: true, sparse: true },
    bio: { type: String, trim: true, default: '' },
    category: { type: String, enum: [...CATEGORIES, ''], default: '' },
    avatarUrl: { type: String, default: '' },
    theme: {
      accent: { type: String, default: '#4f46e5' },
    },
    timezone: { type: String, default: 'Asia/Kolkata' },
    onboarded: { type: Boolean, default: false },
  },
  { timestamps: true },
);

export type UserAttrs = InferSchemaType<typeof userSchema>;
export type UserDoc = HydratedDocument<UserAttrs>;
export const User = model('User', userSchema);

/** Safe public shape of the signed-in user. Never includes passwordHash. */
export function serializeUser(u: UserDoc, opts: { hasPassword?: boolean } = {}) {
  return {
    id: u._id.toString(),
    email: u.email ?? null,
    phone: u.phone ?? null,
    name: u.name ?? '',
    username: u.username ?? null,
    bio: u.bio ?? '',
    category: u.category ?? '',
    avatarUrl: u.avatarUrl || null,
    theme: { accent: u.theme?.accent ?? '#4f46e5' },
    timezone: u.timezone ?? 'Asia/Kolkata',
    onboarded: !!u.onboarded,
    hasPassword: opts.hasPassword ?? !!u.email,
    createdAt: u.createdAt,
  };
}
export type PublicUser = ReturnType<typeof serializeUser>;
