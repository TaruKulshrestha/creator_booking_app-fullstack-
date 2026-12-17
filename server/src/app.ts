import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { env } from './config/env';
import { errorHandler, notFoundHandler } from './lib/errors';
import { UPLOAD_ROOT } from './lib/storage';
import { dbState } from './db';
import { healthRouter } from './routes/health';
import { authRouter } from './routes/auth';
import { meRouter, usernamesRouter } from './routes/me';
import { limiter } from './middleware/rateLimit';
import { availabilityRouter } from './routes/availability';
import { callTypesRouter } from './routes/callTypes';
import { bookingsRouter } from './routes/bookings';
import { publicRouter } from './routes/public';
import './types';

export interface AppOptions {
  /** Per-IP rate limits on auth routes. Off in tests unless enabled. */
  ipLimits?: boolean;
}

export function createApp({ ipLimits = !env.isTest }: AppOptions = {}) {
  const app = express();

  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(
    helmet({
      // Avatars are loaded by the Next.js app on another origin in dev
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );
  app.use(cors({ origin: env.CLIENT_URL, credentials: true }));
  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());

  app.use('/uploads', express.static(UPLOAD_ROOT, { maxAge: '7d', fallthrough: false }));

  const api = express.Router();
  api.use(healthRouter);
  // Fail fast with a clear error instead of waiting on Mongoose's 10s buffer
  api.use((_req, res, next) => {
    if (dbState() === 'connected') return next();
    res.status(503).json({
      error: {
        code: 'DB_UNAVAILABLE',
        message: 'Slotly is having trouble reaching its database. Please try again shortly.',
      },
    });
  });
  api.use('/auth', authRouter({ ipLimits }));
  api.use('/me', meRouter());
  api.use(
    '/usernames',
    ipLimits ? limiter({ windowMs: 60_000, limit: 120 }) : (_req, _res, next) => next(),
    usernamesRouter(),
  );
  api.use('/availability', availabilityRouter());
  api.use('/call-types', callTypesRouter());
  api.use('/bookings', bookingsRouter());
  api.use('/public', publicRouter({ ipLimits }));
  app.use('/api', api);

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
