import { Schema, model, type InferSchemaType } from 'mongoose';

export const OTP_PURPOSES = ['phone_login', 'password_reset'] as const;
export type OtpPurpose = (typeof OTP_PURPOSES)[number];

const otpSchema = new Schema(
  {
    target: { type: String, required: true, index: true },
    purpose: { type: String, enum: OTP_PURPOSES, required: true },
    codeHash: { type: String, required: true, index: true },
    attempts: { type: Number, default: 0 },
    usedAt: { type: Date, default: null },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

// Documents are removed an hour after they expire (kept that long for hourly send limits).
otpSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 3600 });
otpSchema.index({ target: 1, purpose: 1, createdAt: -1 });

export type OtpAttrs = InferSchemaType<typeof otpSchema>;
export const Otp = model('Otp', otpSchema);
