import { Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { ACCENTS, CATEGORIES, User, serializeUser } from '../models/User';
import { requireAuth } from '../middleware/auth';
import { validate } from '../lib/validate';
import { AppError, badRequest, conflict, unauthorized } from '../lib/errors';
import { USERNAME_RE, isReserved, isUsernameAvailable, suggestUsernames } from '../lib/usernames';
import { ALLOWED_IMAGE_TYPES, saveAvatar } from '../lib/storage';

export const MAX_AVATAR_BYTES = 5 * 1024 * 1024;

export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(USERNAME_RE, 'Use 3 to 20 lowercase letters, numbers or underscores');

const profileSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Name must be at least 2 characters')
      .max(50, 'Name must be 50 characters or less'),
    username: usernameSchema,
    bio: z.string().trim().max(160, 'Bio must be 160 characters or less'),
    category: z.enum(CATEGORIES, { error: 'Choose a category' }),
    theme: z.object({ accent: z.enum(ACCENTS, { error: 'Choose one of the accent colours' }) }),
    timezone: z
      .string()
      .refine(
        (tz) => Intl.supportedValuesOf('timeZone').includes(tz) || tz === 'UTC',
        'Unknown time zone',
      ),
  })
  .partial();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_AVATAR_BYTES, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_IMAGE_TYPES.includes(file.mimetype)) cb(null, true);
    else cb(new AppError(400, 'INVALID_FILE', 'Choose a JPG, PNG or WebP image'));
  },
});

async function loadUser(id?: string) {
  const user = await User.findById(id).select('+passwordHash');
  if (!user) throw unauthorized();
  return user;
}

const out = (user: Awaited<ReturnType<typeof loadUser>>) => ({
  user: serializeUser(user, { hasPassword: !!user.passwordHash }),
});

export function meRouter() {
  const r = Router();
  r.use(requireAuth);

  r.get('/', async (req, res) => {
    res.json(out(await loadUser(req.userId)));
  });

  r.patch('/profile', validate({ body: profileSchema }), async (req, res) => {
    const body = req.body as z.infer<typeof profileSchema>;
    const user = await loadUser(req.userId);

    if (body.username !== undefined && body.username !== user.username) {
      if (isReserved(body.username) || !(await isUsernameAvailable(body.username, user.id))) {
        throw conflict('USERNAME_TAKEN', 'Username is taken', {
          suggestions: await suggestUsernames(body.username, user.id),
          fields: { username: 'Username is taken' },
        });
      }
      user.username = body.username;
    }
    if (body.name !== undefined) user.name = body.name;
    if (body.bio !== undefined) user.bio = body.bio;
    if (body.category !== undefined) user.category = body.category;
    if (body.theme?.accent) user.set('theme.accent', body.theme.accent);
    if (body.timezone) user.timezone = body.timezone;

    try {
      await user.save();
    } catch (err: any) {
      if (err?.code === 11000 && err?.keyPattern?.username) {
        throw conflict('USERNAME_TAKEN', 'Username is taken', {
          suggestions: await suggestUsernames(body.username ?? '', user.id),
          fields: { username: 'Username is taken' },
        });
      }
      throw err;
    }
    res.json(out(user));
  });

  r.post('/avatar', upload.single('avatar'), async (req, res) => {
    if (!req.file) throw badRequest('NO_FILE', 'Choose an image to upload');
    const user = await loadUser(req.userId);
    user.avatarUrl = await saveAvatar(user.id, req.file.buffer, user.avatarUrl);
    await user.save();
    res.json({ avatarUrl: user.avatarUrl, ...out(user) });
  });

  r.post('/complete-onboarding', async (req, res) => {
    const user = await loadUser(req.userId);
    const missing: Record<string, string> = {};
    if (!user.name || user.name.length < 2) missing.name = 'Add your name';
    if (!user.username) missing.username = 'Choose a username';
    if (Object.keys(missing).length) {
      throw badRequest('PROFILE_INCOMPLETE', 'Complete your profile first', { fields: missing });
    }
    user.onboarded = true;
    await user.save();
    res.json(out(user));
  });

  return r;
}

export function usernamesRouter() {
  const r = Router();
  r.get('/:name/available', async (req, res) => {
    const name = String(req.params.name).trim().toLowerCase();
    if (!USERNAME_RE.test(name)) {
      res.json({ available: false, reason: 'invalid', suggestions: [] });
      return;
    }
    const available = await isUsernameAvailable(name);
    res.json({
      available,
      ...(available ? {} : { reason: isReserved(name) ? 'reserved' : 'taken' }),
      suggestions: available ? [] : await suggestUsernames(name),
    });
  });
  return r;
}
