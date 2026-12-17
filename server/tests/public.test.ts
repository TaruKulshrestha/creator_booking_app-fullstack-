import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { DateTime } from 'luxon';
import { makeApp, registerUser } from './helpers';
import { DEFAULT_RULES, type BookingRules } from '../src/lib/slots';

const app = makeApp();
const auth = (t: string) => ({ Authorization: `Bearer ${t}` });

/** An onboarded creator with Mon–Fri 10:00–13:00 IST and one 30 min call type */
async function creator(username = 'aanya', rules: Partial<BookingRules> = {}) {
  const { token } = await registerUser(app, `${username}@example.com`);
  await request(app)
    .patch('/api/me/profile')
    .set(auth(token))
    .send({ name: 'Aanya Kapoor', username, category: 'Coach' });
  await request(app).post('/api/me/complete-onboarding').set(auth(token));
  const ct = await request(app)
    .post('/api/call-types')
    .set(auth(token))
    .send({ title: 'Strategy call', durationMin: 30, priceInr: 1500, mode: 'video' });
  await request(app)
    .put('/api/availability')
    .set(auth(token))
    .send({
      timezone: 'Asia/Kolkata',
      rules: { ...DEFAULT_RULES, minNoticeHours: 1, bufferAfterMin: 0, ...rules },
      weekly: Array.from({ length: 7 }, (_, day) => ({
        day,
        enabled: day < 5,
        slots: day < 5 ? [{ start: '10:00', end: '13:00' }] : [],
      })),
      unavailable: [],
    });
  return { token, callTypeId: ct.body.callType.id as string };
}

/** A weekday at least 3 days ahead, as YYYY-MM-DD in IST */
function futureWeekday() {
  let d = DateTime.now().setZone('Asia/Kolkata').plus({ days: 3 });
  while (d.weekday > 5) d = d.plus({ days: 1 });
  return d.toISODate()!;
}

const guest = {
  name: 'Kabir Singh',
  email: 'kabir@example.com',
  company: 'Northwind',
  note: 'We would like to discuss a winter campaign collaboration.',
};

describe('public booking page', () => {
  it('returns the creator profile and active call types only', async () => {
    const { token } = await creator();
    await request(app)
      .post('/api/call-types')
      .set(auth(token))
      .send({ title: 'Hidden', durationMin: 15, priceInr: 0, mode: 'voice', active: false });
    const res = await request(app).get('/api/public/AANYA');
    expect(res.status).toBe(200);
    expect(res.body.creator).toMatchObject({
      name: 'Aanya Kapoor',
      username: 'aanya',
      timezone: 'Asia/Kolkata',
    });
    expect(res.body.callTypes.map((c: { title: string }) => c.title)).toEqual(['Strategy call']);
    expect(JSON.stringify(res.body)).not.toMatch(/email|passwordHash/);
  });

  it('404s for unknown or not-yet-onboarded creators', async () => {
    expect((await request(app).get('/api/public/nobody')).body.error.code).toBe(
      'CREATOR_NOT_FOUND',
    );
    const { token } = await registerUser(app, 'half@example.com');
    await request(app)
      .patch('/api/me/profile')
      .set(auth(token))
      .send({ name: 'Half Done', username: 'halfdone' });
    expect((await request(app).get('/api/public/halfdone')).status).toBe(404);
  });

  it('lists slots and day availability', async () => {
    const { callTypeId } = await creator();
    const date = futureWeekday();
    const slots = await request(app).get(
      `/api/public/aanya/slots?callTypeId=${callTypeId}&date=${date}`,
    );
    expect(slots.status).toBe(200);
    expect(slots.body).toHaveLength(6);

    const days = await request(app).get(
      `/api/public/aanya/days?callTypeId=${callTypeId}&from=${date}&days=7`,
    );
    expect(days.body.days).toHaveLength(7);
    expect(days.body.days[0]).toMatchObject({ date, available: true, slots: 6 });
    expect(days.body.days.some((d: { available: boolean }) => !d.available)).toBe(true); // weekend
  });

  it('creates a request, then rejects the same slot with SLOT_TAKEN', async () => {
    const { callTypeId, token } = await creator();
    const date = futureWeekday();
    const [first] = (
      await request(app).get(`/api/public/aanya/slots?callTypeId=${callTypeId}&date=${date}`)
    ).body;

    const res = await request(app)
      .post('/api/public/aanya/bookings')
      .send({ callTypeId, startAt: first.startAt, guest });
    expect(res.status).toBe(201);
    expect(res.body.booking).toMatchObject({
      status: 'requested',
      title: 'Strategy call',
      priceInr: 1500,
      creatorName: 'Aanya Kapoor',
    });

    const again = await request(app)
      .post('/api/public/aanya/bookings')
      .send({ callTypeId, startAt: first.startAt, guest });
    expect(again.status).toBe(409);
    expect(again.body.error).toMatchObject({
      code: 'SLOT_TAKEN',
      message: 'That time was just booked, please pick another',
    });

    const after = (
      await request(app).get(`/api/public/aanya/slots?callTypeId=${callTypeId}&date=${date}`)
    ).body;
    expect(after).toHaveLength(5);

    const requests = await request(app).get('/api/bookings?tab=requests').set(auth(token));
    expect(requests.body.items[0].guest).toMatchObject({
      name: 'Kabir Singh',
      company: 'Northwind',
    });
  });

  it('accepts only one of several simultaneous requests for the same slot', async () => {
    const { callTypeId, token } = await creator();
    const date = futureWeekday();
    const [slot] = (
      await request(app).get(`/api/public/aanya/slots?callTypeId=${callTypeId}&date=${date}`)
    ).body;
    const results = await Promise.all(
      Array.from({ length: 5 }, (_, i) =>
        request(app)
          .post('/api/public/aanya/bookings')
          .send({
            callTypeId,
            startAt: slot.startAt,
            guest: { ...guest, email: `g${i}@example.com` },
          }),
      ),
    );
    const statuses = results.map((r) => r.status).sort();
    expect(statuses).toEqual([201, 409, 409, 409, 409]);
    results
      .filter((r) => r.status === 409)
      .forEach((r) => expect(r.body.error.code).toBe('SLOT_TAKEN'));
    const requests = await request(app).get('/api/bookings?tab=requests').set(auth(token));
    expect(requests.body.items).toHaveLength(1);
  });

  it('rejects times that are not real slots, and validates guest details', async () => {
    const { callTypeId } = await creator();
    const date = futureWeekday();
    const odd = DateTime.fromISO(`${date}T10:10`, { zone: 'Asia/Kolkata' }).toUTC().toISO();
    expect(
      (
        await request(app)
          .post('/api/public/aanya/bookings')
          .send({ callTypeId, startAt: odd, guest })
      ).body.error.code,
    ).toBe('OUTSIDE_BOOKING_RULES');

    const night = DateTime.fromISO(`${date}T22:00`, { zone: 'Asia/Kolkata' }).toUTC().toISO();
    expect(
      (
        await request(app)
          .post('/api/public/aanya/bookings')
          .send({ callTypeId, startAt: night, guest })
      ).status,
    ).toBe(400);

    const [slot] = (
      await request(app).get(`/api/public/aanya/slots?callTypeId=${callTypeId}&date=${date}`)
    ).body;
    const bad = await request(app)
      .post('/api/public/aanya/bookings')
      .send({
        callTypeId,
        startAt: slot.startAt,
        guest: { ...guest, email: 'nope', note: 'too short' },
      });
    expect(bad.status).toBe(400);
    expect(Object.keys(bad.body.error.details.fields)).toEqual(['guest.email']);

    const short = await request(app)
      .post('/api/public/aanya/bookings')
      .send({ callTypeId, startAt: slot.startAt, guest: { ...guest, note: 'too short' } });
    expect(short.status).toBe(400);
    expect(short.body.error.details.fields).toEqual({
      'guest.note': 'Tell them a bit more (at least 20 characters)',
    });
  });

  it('rate limits booking creation to 5 per hour per IP when enabled', async () => {
    const limited = makeApp({ ipLimits: true });
    for (let i = 0; i < 5; i++) {
      const res = await request(limited).post('/api/public/nobody/bookings').send({});
      expect(res.status).not.toBe(429);
    }
    const res = await request(limited).post('/api/public/nobody/bookings').send({});
    expect(res.status).toBe(429);
  });
});
