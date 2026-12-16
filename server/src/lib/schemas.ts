import { z } from 'zod';

export const emailSchema = z
  .string({ error: 'Enter a valid email address' })
  .trim()
  .toLowerCase()
  .pipe(z.email('Enter a valid email address').max(254));

/** E.164. Indian numbers must be 10 digits starting with 6-9. */
export const phoneSchema = z
  .string({ error: 'Enter a valid phone number' })
  .trim()
  .transform((v) => v.replace(/[\s()-]/g, ''))
  .refine((v) => /^\+[1-9]\d{7,14}$/.test(v), 'Enter a valid phone number')
  .refine((v) => !v.startsWith('+91') || /^\+91[6-9]\d{9}$/.test(v), 'Enter a valid phone number');

export const passwordInput = z
  .string({ error: 'Enter your password' })
  .min(1, 'Enter your password')
  .max(128);
