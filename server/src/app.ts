import path from 'node:path';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { env } from './config/env';
import { errorHandler, notFoundHandler } from './lib/errors';
import { healthRouter } from './routes/health';
import { authRouter } from './routes/auth';
import { meRouter } from './routes/me';
import './types';

export const UPLOAD_DIR = path.resolve(__dirname, '..', 'uploads');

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

  app.use('/uploads', express.static(UPLOAD_DIR, { maxAge: '7d', fallthrough: false }));

  const api = express.Router();
  api.use(healthRouter);
  api.use('/auth', authRouter({ ipLimits }));
  api.use('/me', meRouter());
  app.use('/api', api);

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
