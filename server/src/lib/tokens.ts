import jwt from 'jsonwebtoken';
import type { Request, Response } from 'express';
import type { Types } from 'mongoose';
import { env } from '../config/env';
import { RefreshToken } from '../models/RefreshToken';
import { randomToken, sha256 } from './crypto';

export const ACCESS_TTL_SEC = 15 * 60;
export const REFRESH_TTL_MS = 30 * 24 * 60 * 60 * 1000;
export const REFRESH_COOKIE = 'slotly_rt';
const COOKIE_PATH = '/api/auth';

export function signAccessToken(userId: string) {
  return jwt.sign({ sub: userId }, env.JWT_ACCESS_SECRET, {
    expiresIn: ACCESS_TTL_SEC,
    issuer: 'slotly',
  });
}

export function verifyAccessToken(token: string): string | null {
  try {
    const payload = jwt.verify(token, env.JWT_ACCESS_SECRET, { issuer: 'slotly' });
    return typeof payload === 'object' && typeof payload.sub === 'string' ? payload.sub : null;
  } catch {
    return null;
  }
}

/** Create a refresh token (48 random bytes), store its SHA-256 and set the httpOnly cookie. */
export async function issueRefreshToken(
  userId: Types.ObjectId | string,
  req: Request,
  res: Response,
) {
  const token = randomToken(48);
  await RefreshToken.create({
    userId,
    tokenHash: sha256(token),
    expiresAt: new Date(Date.now() + REFRESH_TTL_MS),
    userAgent: (req.get('user-agent') ?? '').slice(0, 200),
  });
  res.cookie(REFRESH_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.isProd,
    path: COOKIE_PATH,
    maxAge: REFRESH_TTL_MS,
  });
}

export function clearRefreshCookie(res: Response) {
  res.clearCookie(REFRESH_COOKIE, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.isProd,
    path: COOKIE_PATH,
  });
}

export async function revokeAllForUser(userId: Types.ObjectId | string) {
  await RefreshToken.updateMany({ userId, revokedAt: null }, { $set: { revokedAt: new Date() } });
}
