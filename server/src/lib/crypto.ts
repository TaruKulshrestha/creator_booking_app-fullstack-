import crypto from 'node:crypto';
import { env } from '../config/env';

export const sha256 = (value: string) => crypto.createHash('sha256').update(value).digest('hex');

/** Keyed hash for short secrets (OTP codes) so a DB leak can't be brute forced offline. */
export const hmac = (value: string) =>
  crypto.createHmac('sha256', env.JWT_ACCESS_SECRET).update(value).digest('hex');

export const randomToken = (bytes: number) => crypto.randomBytes(bytes).toString('base64url');

export const randomCode = (digits = 6) =>
  crypto
    .randomInt(0, 10 ** digits)
    .toString()
    .padStart(digits, '0');

export function safeEqual(a: string, b: string) {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && crypto.timingSafeEqual(ab, bb);
}
