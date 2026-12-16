import { rateLimit, type Options } from 'express-rate-limit';
import type { Request } from 'express';

/** express-rate-limit with Slotly's error shape. */
export function limiter(opts: {
  windowMs: number;
  limit: number;
  message?: string;
  key?: (req: Request) => string;
  skipSuccessfulRequests?: boolean;
}) {
  const options: Partial<Options> = {
    windowMs: opts.windowMs,
    limit: opts.limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    skipSuccessfulRequests: opts.skipSuccessfulRequests,
    handler: (_req, res, _next, o) => {
      const retryAfterSec = Math.ceil(o.windowMs / 1000);
      res.status(429).json({
        error: {
          code: 'TOO_MANY_REQUESTS',
          message: opts.message ?? 'Too many attempts, try again later',
          details: { retryAfterSec },
        },
      });
    },
  };
  if (opts.key) {
    const key = opts.key;
    options.keyGenerator = (req) => key(req);
  }
  return rateLimit(options);
}
