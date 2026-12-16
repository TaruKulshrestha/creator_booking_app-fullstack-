import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import { env } from '../config/env';
import { User, serializeUser, type UserDoc } from '../models/User';
import { Otp } from '../models/Otp';
import { RefreshToken } from '../models/RefreshToken';
import { validate } from '../lib/validate';
import { AppError, badRequest, conflict, tooMany, unauthorized } from '../lib/errors';
import { hashPassword, isStrongPassword, verifyPassword } from '../lib/password';
import { hmac, randomCode, randomToken, safeEqual, sha256 } from '../lib/crypto';
import {
  REFRESH_COOKIE,
  clearRefreshCookie,
  issueRefreshToken,
  revokeAllForUser,
  signAccessToken,
} from '../lib/tokens';
import { deliver, sendEmail, sendSms } from '../lib/notify';
import { emailSchema, passwordInput, phoneSchema } from '../lib/schemas';
import { requireAuth } from '../middleware/auth';
import { limiter } from '../middleware/rateLimit';

export const OTP_TTL_MS = 10 * 60 * 1000;
export const OTP_MAX_ATTEMPTS = 5;
export const OTP_RESEND_MS = 30 * 1000;
export const OTP_MAX_PER_HOUR = 5;
export const RESET_TTL_MS = 30 * 60 * 1000;

const weakPassword = () => badRequest('WEAK_PASSWORD', 'Password is too weak');

async function startSession(user: UserDoc, req: Request, res: Response, status = 200, extra = {}) {
  await issueRefreshToken(user._id, req, res);
  const withHash = await User.findById(user._id).select('+passwordHash');
  res.status(status).json({
    accessToken: signAccessToken(user._id.toString()),
    user: serializeUser(user, { hasPassword: !!withHash?.passwordHash }),
    ...extra,
  });
}

export function authRouter({ ipLimits = true }: { ipLimits?: boolean } = {}) {
  const r = Router();

  // 10 requests / minute / IP on credential endpoints (disabled in tests by default)
  const ipLimit = ipLimits
    ? limiter({ windowMs: 60_000, limit: 10 })
    : (_req: Request, _res: Response, next: () => void) => next();
  const refreshLimit = ipLimits
    ? limiter({ windowMs: 60_000, limit: 60 })
    : (_req: Request, _res: Response, next: () => void) => next();

  // 5 failed logins per email per 15 minutes
  const loginLockout = limiter({
    windowMs: 15 * 60_000,
    limit: 5,
    skipSuccessfulRequests: true,
    key: (req) =>
      `login:${String(req.body?.email ?? '')
        .trim()
        .toLowerCase()}`,
  });

  r.post(
    '/check-email',
    ipLimit,
    validate({ body: z.object({ email: emailSchema }) }),
    async (req, res) => {
      const exists = await User.exists({ email: req.body.email });
      res.json({ exists: !!exists });
    },
  );

  r.post(
    '/register',
    ipLimit,
    validate({ body: z.object({ email: emailSchema, password: z.string().max(128) }) }),
    async (req, res) => {
      const { email, password } = req.body;
      if (!isStrongPassword(password)) throw weakPassword();
      if (await User.exists({ email }))
        throw conflict('EMAIL_TAKEN', 'An account with this email already exists');
      let user: UserDoc;
      try {
        user = await User.create({ email, passwordHash: await hashPassword(password) });
      } catch (err: any) {
        if (err?.code === 11000)
          throw conflict('EMAIL_TAKEN', 'An account with this email already exists');
        throw err;
      }
      await startSession(user, req, res, 201);
    },
  );

  r.post(
    '/login',
    ipLimit,
    validate({ body: z.object({ email: emailSchema, password: passwordInput }) }),
    loginLockout,
    async (req, res) => {
      const { email, password } = req.body;
      const user = await User.findOne({ email }).select('+passwordHash');
      if (!user?.passwordHash || !(await verifyPassword(password, user.passwordHash))) {
        throw unauthorized('INCORRECT_PASSWORD', 'Incorrect password. Try again or reset it.');
      }
      await startSession(user, req, res);
    },
  );

  r.post(
    '/otp/send',
    ipLimit,
    validate({ body: z.object({ phone: phoneSchema }) }),
    async (req, res) => {
      const phone: string = req.body.phone;
      const now = Date.now();
      const recent = await Otp.find({
        target: phone,
        purpose: 'phone_login',
        createdAt: { $gte: new Date(now - 60 * 60_000) },
      })
        .sort({ createdAt: -1 })
        .lean();
      const last = recent[0];
      if (last && now - last.createdAt.getTime() < OTP_RESEND_MS) {
        const retryAfterSec = Math.ceil((OTP_RESEND_MS - (now - last.createdAt.getTime())) / 1000);
        throw new AppError(
          429,
          'OTP_COOLDOWN',
          `Please wait ${retryAfterSec}s before requesting a new code`,
          {
            retryAfterSec,
          },
        );
      }
      if (recent.length >= OTP_MAX_PER_HOUR) {
        throw tooMany('Too many codes requested. Try again in an hour.');
      }

      // Only the newest code is valid
      await Otp.updateMany(
        { target: phone, purpose: 'phone_login', usedAt: null },
        { $set: { usedAt: new Date() } },
      );
      const code = randomCode(6);
      await Otp.create({
        target: phone,
        purpose: 'phone_login',
        codeHash: hmac(`${phone}:${code}`),
        expiresAt: new Date(now + OTP_TTL_MS),
      });
      deliver(sendSms(phone, `${code} is your Slotly code. It expires in 10 minutes.`));
      if (env.DEMO_MODE) console.log(`[otp] ${phone} → ${code}`);
      res.json({
        sent: true,
        expiresInSec: OTP_TTL_MS / 1000,
        resendInSec: OTP_RESEND_MS / 1000,
        ...(env.DEMO_MODE ? { demoCode: code } : {}),
      });
    },
  );

  r.post(
    '/otp/verify',
    ipLimit,
    validate({
      body: z.object({
        phone: phoneSchema,
        code: z
          .string()
          .trim()
          .regex(/^\d{6}$/, 'Enter the 6 digit code'),
      }),
    }),
    async (req, res) => {
      const { phone, code } = req.body as { phone: string; code: string };
      const otp = await Otp.findOne({ target: phone, purpose: 'phone_login', usedAt: null }).sort({
        createdAt: -1,
      });
      const expired = () => badRequest('CODE_EXPIRED', 'Code expired, request a new one');
      if (!otp || otp.expiresAt.getTime() <= Date.now() || otp.attempts >= OTP_MAX_ATTEMPTS)
        throw expired();

      if (!safeEqual(otp.codeHash, hmac(`${phone}:${code}`))) {
        otp.attempts += 1;
        if (otp.attempts >= OTP_MAX_ATTEMPTS) otp.usedAt = new Date();
        await otp.save();
        const attemptsLeft = OTP_MAX_ATTEMPTS - otp.attempts;
        if (attemptsLeft <= 0) throw expired();
        throw badRequest(
          'INCORRECT_CODE',
          `Incorrect code. ${attemptsLeft} attempt${attemptsLeft === 1 ? '' : 's'} left.`,
          { attemptsLeft },
        );
      }

      otp.usedAt = new Date();
      await otp.save();
      let user = await User.findOne({ phone });
      const isNew = !user;
      if (!user) {
        try {
          user = await User.create({ phone });
        } catch (err: any) {
          if (err?.code !== 11000) throw err;
          user = await User.findOne({ phone });
        }
      }
      await startSession(user!, req, res, 200, { isNew });
    },
  );

  r.post(
    '/forgot-password',
    ipLimit,
    validate({ body: z.object({ email: emailSchema }) }),
    async (req, res) => {
      const { email } = req.body;
      const user = await User.findOne({ email }).select('+passwordHash');
      let demoLink: string | undefined;
      if (user) {
        const token = randomToken(32);
        // Previous links stop working once a new one is issued
        await Otp.updateMany(
          { target: email, purpose: 'password_reset', usedAt: null },
          { $set: { usedAt: new Date() } },
        );
        await Otp.create({
          target: email,
          purpose: 'password_reset',
          codeHash: sha256(token),
          expiresAt: new Date(Date.now() + RESET_TTL_MS),
        });
        const link = `${env.CLIENT_URL}/reset-password?token=${token}`;
        deliver(
          sendEmail(
            email,
            'Reset your Slotly password',
            `<p>Hi${user.name ? ` ${user.name}` : ''},</p><p>Use the link below to set a new password. It expires in 30 minutes and can be used once.</p><p><a href="${link}">Reset password</a></p><p>If you didn't ask for this, you can ignore this email.</p>`,
            `Reset your Slotly password (valid 30 minutes): ${link}`,
          ),
        );
        if (env.DEMO_MODE) demoLink = link;
      }
      // Same response whether or not the account exists
      res.json({ sent: true, ...(demoLink ? { demoLink } : {}) });
    },
  );

  const findResetToken = async (token: string) => {
    const otp = await Otp.findOne({
      purpose: 'password_reset',
      codeHash: sha256(token),
      usedAt: null,
    });
    if (!otp || otp.expiresAt.getTime() <= Date.now()) return null;
    return otp;
  };

  r.post(
    '/reset-password/verify',
    ipLimit,
    validate({ body: z.object({ token: z.string().min(10).max(200) }) }),
    async (req, res) => {
      const otp = await findResetToken(req.body.token);
      res.json({ valid: !!otp });
    },
  );

  r.post(
    '/reset-password',
    ipLimit,
    validate({
      body: z.object({ token: z.string().min(1).max(200), password: z.string().max(128) }),
    }),
    async (req, res) => {
      const { token, password } = req.body;
      const otp = await findResetToken(token);
      if (!otp) throw badRequest('INVALID_TOKEN', 'This link has expired');
      if (!isStrongPassword(password)) throw weakPassword();
      const user = await User.findOne({ email: otp.target });
      if (!user) throw badRequest('INVALID_TOKEN', 'This link has expired');
      // Single use: claim the token atomically
      const claimed = await Otp.updateOne(
        { _id: otp._id, usedAt: null },
        { $set: { usedAt: new Date() } },
      );
      if (claimed.modifiedCount !== 1) throw badRequest('INVALID_TOKEN', 'This link has expired');
      await User.updateOne(
        { _id: user._id },
        { $set: { passwordHash: await hashPassword(password) } },
      );
      await revokeAllForUser(user._id); // sign out other devices
      await startSession(user, req, res);
    },
  );

  r.post('/refresh', refreshLimit, async (req, res) => {
    const token: string | undefined = req.cookies?.[REFRESH_COOKIE];
    if (!token) throw unauthorized('NO_SESSION', 'Not signed in');
    // Atomically revoke the presented token (rotation): it can only be used once.
    const current = await RefreshToken.findOneAndUpdate(
      { tokenHash: sha256(token), revokedAt: null, expiresAt: { $gt: new Date() } },
      { $set: { revokedAt: new Date() } },
    );
    if (!current) {
      clearRefreshCookie(res);
      throw unauthorized('INVALID_SESSION', 'Your session has expired. Please log in again.');
    }
    const user = await User.findById(current.userId);
    if (!user) {
      clearRefreshCookie(res);
      throw unauthorized('INVALID_SESSION', 'Your session has expired. Please log in again.');
    }
    await startSession(user, req, res);
  });

  r.post('/logout', async (req, res) => {
    const token: string | undefined = req.cookies?.[REFRESH_COOKIE];
    if (token)
      await RefreshToken.updateOne(
        { tokenHash: sha256(token) },
        { $set: { revokedAt: new Date() } },
      );
    clearRefreshCookie(res);
    res.json({ ok: true });
  });

  r.post('/logout-all', requireAuth, async (req, res) => {
    await revokeAllForUser(req.userId!);
    clearRefreshCookie(res);
    res.json({ ok: true });
  });

  r.post(
    '/change-password',
    requireAuth,
    ipLimit,
    validate({
      body: z.object({ currentPassword: passwordInput, newPassword: z.string().max(128) }),
    }),
    async (req, res) => {
      const user = await User.findById(req.userId).select('+passwordHash');
      if (!user) throw unauthorized();
      if (!user.passwordHash)
        throw badRequest('NO_PASSWORD', 'This account signs in with a phone number');
      // 400 (not 401) so the client doesn't treat it as an expired session
      if (!(await verifyPassword(req.body.currentPassword, user.passwordHash))) {
        throw badRequest('INCORRECT_PASSWORD', 'Current password is incorrect', {
          fields: { currentPassword: 'Current password is incorrect' },
        });
      }
      if (!isStrongPassword(req.body.newPassword)) throw weakPassword();
      user.passwordHash = await hashPassword(req.body.newPassword);
      await user.save();
      // Keep this device signed in, sign out everything else
      await revokeAllForUser(user._id);
      await startSession(user, req, res);
    },
  );

  return r;
}
