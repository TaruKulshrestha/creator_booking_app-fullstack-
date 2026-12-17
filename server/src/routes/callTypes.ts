import { Router } from 'express';
import { z } from 'zod';
import { CallType, serializeCallType } from '../models/CallType';
import { requireAuth } from '../middleware/auth';
import { validate } from '../lib/validate';
import { forbidden, notFound } from '../lib/errors';

export const callTypeSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, 'Title must be at least 2 characters')
    .max(60, 'Title must be 60 characters or less'),
  description: z.string().trim().max(300, 'Description must be 300 characters or less').default(''),
  durationMin: z
    .number({ error: 'Choose a duration' })
    .int('Duration must be whole minutes')
    .min(5, 'Duration must be at least 5 minutes')
    .max(240, 'Duration must be 4 hours or less'),
  priceInr: z
    .number({ error: 'Enter a price' })
    .int('Price must be a whole number')
    .min(0, 'Price cannot be negative')
    .max(1_000_000, 'Price must be ₹10,00,000 or less'),
  mode: z.enum(['video', 'voice']),
  active: z.boolean().default(true),
});

async function ownCallType(id: string, userId: string) {
  const c = await CallType.findById(id);
  if (!c) throw notFound('Call type not found');
  if (c.creatorId.toString() !== userId) throw forbidden();
  return c;
}

export function callTypesRouter() {
  const r = Router();
  r.use(requireAuth);

  r.get('/', async (req, res) => {
    const items = await CallType.find({ creatorId: req.userId }).sort({ createdAt: 1, _id: 1 });
    res.json({ callTypes: items.map(serializeCallType) });
  });

  r.post('/', validate({ body: callTypeSchema }), async (req, res) => {
    const c = await CallType.create({ ...req.body, creatorId: req.userId });
    res.status(201).json({ callType: serializeCallType(c) });
  });

  r.patch('/:id', validate({ body: callTypeSchema.partial() }), async (req, res) => {
    const c = await ownCallType(String(req.params.id), req.userId!);
    c.set(req.body);
    await c.save();
    res.json({ callType: serializeCallType(c) });
  });

  // Bookings keep their own copy of title, price and duration, so they are unaffected.
  r.delete('/:id', async (req, res) => {
    const c = await ownCallType(String(req.params.id), req.userId!);
    await c.deleteOne();
    res.json({ ok: true });
  });

  return r;
}
