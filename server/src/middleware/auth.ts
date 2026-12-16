import type { RequestHandler } from 'express';
import { unauthorized } from '../lib/errors';
import { verifyAccessToken } from '../lib/tokens';

export const requireAuth: RequestHandler = (req, _res, next) => {
  const header = req.get('authorization') ?? '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) return next(unauthorized());
  const userId = verifyAccessToken(token);
  if (!userId) return next(unauthorized('TOKEN_EXPIRED', 'Your session has expired'));
  req.userId = userId;
  next();
};
