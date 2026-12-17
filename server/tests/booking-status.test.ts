import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { DateTime } from 'luxon';
import { makeApp, registerUser } from './helpers';
import { DEFAULT_RULES } from '../src/lib/slots';
import { Booking } from '../src/models/Booking';

const app = makeApp();
const auth = (t: string) => ({ Authorization: `Bearer ${t}` });
const TZ = 'Asia/Kolkata';
const H = 3600_000;

async function setup(cancelCutoffHours = 24) {
  const { token } = await registerUser(app, 'aanya@example.com');
  await request(app)
    .patch('/api/me/profile')
    .set(auth(token))
    .send({ name: 'Aanya Kapoor', username: 'aanya', category: 'Coach' });
  await request(app).post('/api/me/complete-onboarding').set(auth(token));
  const ct = await request(app)
    .post('/api/call-types')
    .set(auth(token))
    .send({ title: 'Strategy call', durationMin: 30, priceInr: 1500, mode: 'video' });
  await request(app)
    .put('/api/availability')
    .set(auth(token))
    .send({
      timezone: TZ,
      rules: { ...DEFAULT_RULES, minNoticeHours: 1, bufferAfterMin: 0, cancelCutoffHours },
      weekly: Array.from({ length: 7 }, (_, day) => ({
        day,
        enabled: day < 5,
        slots: day < 5 ? [{ start: '10:00', end: '13:00' }] : [],
      })),
      unavailable: [],
    });
  const callTypeId = ct.body.callType.id as string;

  let d = DateTime.now().setZone(TZ).plus({ days: 4 });
  while (d.weekday > 5) d = d.plus({ days: 1 });
  const slots = (
    await request(app).get(`/api/public/aanya/slots?callTypeId=${callTypeId}&date=${d.toISODate()}`)
  ).body as { startAt: string }[];

  const book = async (i: number) => {
    const res = await request(app)
      .post('/api/public/aanya/bookings')
      .send({
        callTypeId,
        startAt: slots[i].startAt,
        guest: {
          name: 'Kabir Singh',
          email: `kabir${i}@example.com`,
          company: 'Northwind',
          note: 'We would like to discuss a winter campaign collaboration.',
        },
      });
    expect(res.status).toBe(201);
    return {
      id: res.body.booking.id as string,
      token: res.body.statusToken as string,
      url: res.body.statusUrl as string,
    };
  };
  return { token, book };
}

const status = (id: string, token: string) =>
  request(app).get(`/api/public/bookings/${id}?token=${encodeURIComponent(token)}`);
const guestCancel = (id: string, token: string, reason = '') =>
  request(app)
    .post(`/api/public/bookings/${id}/cancel?token=${encodeURIComponent(token)}`)
    .send({ reason });

describe('guest booking status page', () => {
  it('returns the token once and stores only its hash', async () => {
    const { book } = await setup();
    const b = await book(0);
    expect(b.token.length).toBeGreaterThanOrEqual(32);
    expect(b.url).toBe(`/booking/${b.id}?token=${b.token}`);
    const stored = await Booking.findById(b.id).select('+statusTokenHash').lean();
    expect(stored!.statusTokenHash).toMatch(/^[a-f0-9]{64}$/);
    expect(stored!.statusTokenHash).not.toContain(b.token);
  });

  it('shows status with the right token and nothing private', async () => {
    const { book } = await setup();
    const b = await book(0);
    const res = await status(b.id, b.token);
    expect(res.status).toBe(200);
    expect(res.body.booking).toMatchObject({
      id: b.id,
      status: 'requested',
      title: 'Strategy call',
      guestName: 'Kabir Singh',
      meetingUrl: null,
      canCancel: true,
    });
    expect(res.body.creator).toMatchObject({ name: 'Aanya Kapoor', username: 'aanya' });
    const raw = JSON.stringify(res.body);
    expect(raw).not.toMatch(/aanya@example\.com|kabir0@example\.com|statusTokenHash|creatorId/);
  });

  it('rejects a wrong token, another booking’s token, an unknown id and a missing token', async () => {
    const { book } = await setup();
    const a = await book(0);
    const b = await book(1);
    for (const res of [
      await status(a.id, 'x'.repeat(32)),
      await status(a.id, b.token),
      await status('0123456789abcdef01234567', a.token),
      await status('not-an-id', a.token),
    ]) {
      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('BOOKING_NOT_FOUND');
    }
    expect((await request(app).get(`/api/public/bookings/${a.id}`)).status).toBe(400);
    expect((await guestCancel(a.id, b.token)).status).toBe(404);
    expect((await status(a.id, a.token)).body.booking.status).toBe('requested');
  });

  it('follows the creator: confirmed shows the meeting link, declined shows the reason', async () => {
    const { token, book } = await setup();
    const a = await book(0);
    await request(app).post(`/api/bookings/${a.id}/accept`).set(auth(token));
    const confirmed = (await status(a.id, a.token)).body.booking;
    expect(confirmed.status).toBe('confirmed');
    expect(confirmed.meetingUrl).toMatch(/^https:\/\/meet\.jit\.si\//);

    const b = await book(2);
    await request(app)
      .post(`/api/bookings/${b.id}/decline`)
      .set(auth(token))
      .send({ reason: 'not_available', note: 'Travelling that week' });
    // Still inside the creator's undo window: not shown yet
    expect((await status(b.id, b.token)).body.booking.status).toBe('requested');
    await Booking.collection.updateOne(
      { _id: (await Booking.findById(b.id))!._id },
      { $set: { declinedAt: new Date(Date.now() - 60_000) } },
    );
    expect((await status(b.id, b.token)).body.booking).toMatchObject({
      status: 'declined',
      declineReason: "I'm not available at this time",
      declineNote: 'Travelling that week',
      canCancel: false,
    });
  });
});

describe('guest cancel', () => {
  it('cancels before the cutoff and tells the creator who cancelled', async () => {
    const { token, book } = await setup(24);
    const b = await book(0);
    const res = await guestCancel(b.id, b.token, 'Plans changed');
    expect(res.status).toBe(200);
    expect(res.body.booking).toMatchObject({
      status: 'cancelled',
      cancelledBy: 'guest',
      cancelReason: 'Plans changed',
      canCancel: false,
    });
    const seen = await request(app).get(`/api/bookings/${b.id}`).set(auth(token));
    expect(seen.body.booking).toMatchObject({ status: 'cancelled', cancelledBy: 'guest' });

    const again = await guestCancel(b.id, b.token);
    expect(again.status).toBe(409);
    expect(again.body.error.code).toBe('INVALID_TRANSITION');
  });

  it('refuses after the cutoff with TOO_LATE_TO_CANCEL', async () => {
    const { book } = await setup(24);
    const b = await book(0);
    // Move the call to 10 hours from now: inside the 24 hour cutoff
    const startAt = new Date(Date.now() + 10 * H);
    await Booking.collection.updateOne(
      { _id: (await Booking.findById(b.id))!._id },
      { $set: { startAt, endAt: new Date(startAt.getTime() + 30 * 60_000) } },
    );
    expect((await status(b.id, b.token)).body.booking.canCancel).toBe(false);
    const res = await guestCancel(b.id, b.token);
    expect(res.status).toBe(400);
    expect(res.body.error).toMatchObject({
      code: 'TOO_LATE_TO_CANCEL',
      message: 'Too late to cancel, contact the creator',
    });
    expect((await status(b.id, b.token)).body.booking.status).toBe('requested');
  });

  it("uses the creator's current cutoff", async () => {
    const { token, book } = await setup(1);
    const b = await book(0);
    const startAt = new Date(Date.now() + 10 * H);
    await Booking.collection.updateOne(
      { _id: (await Booking.findById(b.id))!._id },
      { $set: { startAt, endAt: new Date(startAt.getTime() + 30 * 60_000) } },
    );
    // 1 hour cutoff: 10 hours ahead is fine
    expect((await status(b.id, b.token)).body.booking.canCancel).toBe(true);
    const a = (await request(app).get('/api/availability').set(auth(token))).body.availability;
    await request(app)
      .put('/api/availability')
      .set(auth(token))
      .send({ ...a, rules: { ...a.rules, cancelCutoffHours: 12 } });
    expect((await guestCancel(b.id, b.token)).body.error.code).toBe('TOO_LATE_TO_CANCEL');
  });
});
