import { Router } from 'express';
import { dbState } from '../db';
import { env } from '../config/env';

export const healthRouter = Router();

healthRouter.get('/health', (_req, res) => {
  const db = dbState();
  res.status(db === 'connected' ? 200 : 503).json({
    status: db === 'connected' ? 'ok' : 'degraded',
    db,
    demoMode: env.DEMO_MODE,
    time: new Date().toISOString(),
  });
});
