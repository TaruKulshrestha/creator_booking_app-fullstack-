import { Router } from 'express';
import { User, serializeUser } from '../models/User';
import { requireAuth } from '../middleware/auth';
import { unauthorized } from '../lib/errors';

export function meRouter() {
  const r = Router();
  r.use(requireAuth);

  r.get('/', async (req, res) => {
    const user = await User.findById(req.userId).select('+passwordHash');
    if (!user) throw unauthorized();
    res.json({ user: serializeUser(user, { hasPassword: !!user.passwordHash }) });
  });

  return r;
}
