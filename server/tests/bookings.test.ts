import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { makeApp, registerUser } from './helpers';
import { Booking, type BookingStatus } from '../src/models/Booking';

const app = makeApp();
const auth = (t: string) => ({ Authorization: `Bearer ${t}` });
const H = 60 * 60 * 1000;

async function makeBooking(
  creatorId: string,
  startInMs: number,
  status: BookingStatus = 'requested',
  minutes = 30,
) {
  const startAt = new Date(Date.now() + startInMs);
  return Booking.create({
    creatorId,
    title: '1:1 Strategy call',
    guest: {
      name: 'Kabir Singh',
      email: 'kabir@example.com',
      company: 'Acme',
      note: 'Let us talk about a campaign',
    },
    startAt,
    endAt: new Date(startAt.getTime() + minutes * 60_000),
    durationMin: minutes,
    priceInr: 1500,
    mode: 'video',
    status,
  });
}

describe('booking state transitions', () => {
  it('accepts a request, creating a Jitsi meeting link', async () => {
    const { token, user } = await registerUser(app);
    const b = await makeBooking(user.id, 24 * H);
    const res = await request(app).post(`/api/bookings/${b.id}/accept`).set(auth(token));
    expect(res.status).toBe(200);
    expect(res.body.booking.status).toBe('confirmed');
    expect(res.body.booking.meetingUrl).toMatch(
      new RegExp(`^https://meet\\.jit\\.si/slotly-${b.id}-[a-f0-9]+$`),
    );
    // accepting twice is an invalid transition
    const again = await request(app).post(`/api/bookings/${b.id}/accept`).set(auth(token));
    expect(again.status).toBe(409);
    expect(again.body.error.code).toBe('INVALID_TRANSITION');
  });

  it('rejects accepting a request that clashes with a confirmed call', async () => {
    const { token, user } = await registerUser(app);
    await makeBooking(user.id, 24 * H, 'confirmed', 60);
    const b = await makeBooking(user.id, 24 * H + 30 * 60_000);
    const res = await request(app).post(`/api/bookings/${b.id}/accept`).set(auth(token));
    expect(res.status).toBe(409);
    expect(res.body.error).toMatchObject({
      code: 'SLOT_CLASH',
      message: 'You already have a call at this time',
    });
  });

  it('rejects accepting an expired request', async () => {
    const { token, user } = await registerUser(app);
    const b = await makeBooking(user.id, -H);
    const res = await request(app).post(`/api/bookings/${b.id}/accept`).set(auth(token));
    expect(res.body.error.code).toBe('REQUEST_EXPIRED');
  });

  it('declines with a reason and can undo within 10 seconds only', async () => {
    const { token, user } = await registerUser(app);
    const b = await makeBooking(user.id, 24 * H);
    const bad = await request(app)
      .post(`/api/bookings/${b.id}/decline`)
      .set(auth(token))
      .send({ reason: 'bored' });
    expect(bad.status).toBe(400);

    const res = await request(app)
      .post(`/api/bookings/${b.id}/decline`)
      .set(auth(token))
      .send({ reason: 'price_too_low', note: 'My rate is higher' });
    expect(res.body.booking).toMatchObject({
      status: 'declined',
      declineReason: 'price_too_low',
      declineNote: 'My rate is higher',
    });

    const undo = await request(app).post(`/api/bookings/${b.id}/undo-decline`).set(auth(token));
    expect(undo.status).toBe(200);
    expect(undo.body.booking.status).toBe('requested');

    await request(app)
      .post(`/api/bookings/${b.id}/decline`)
      .set(auth(token))
      .send({ reason: 'other' });
    await Booking.updateOne(
      { _id: b._id },
      { $set: { declinedAt: new Date(Date.now() - 11_000) } },
    );
    const late = await request(app).post(`/api/bookings/${b.id}/undo-decline`).set(auth(token));
    expect(late.status).toBe(409);
    expect(late.body.error.code).toBe('UNDO_EXPIRED');
  });

  it('only cancels confirmed calls and only completes them after they end', async () => {
    const { token, user } = await registerUser(app);
    const req = await makeBooking(user.id, 24 * H);
    expect(
      (
        await request(app)
          .post(`/api/bookings/${req.id}/cancel`)
          .set(auth(token))
          .send({ reason: 'Sick' })
      ).status,
    ).toBe(409);
    expect(
      (await request(app).post(`/api/bookings/${req.id}/complete`).set(auth(token))).status,
    ).toBe(409);

    const future = await makeBooking(user.id, 24 * H, 'confirmed');
    const early = await request(app).post(`/api/bookings/${future.id}/complete`).set(auth(token));
    expect(early.body.error.code).toBe('NOT_ENDED');
    const cancelled = await request(app)
      .post(`/api/bookings/${future.id}/cancel`)
      .set(auth(token))
      .send({ reason: 'Sick' });
    expect(cancelled.body.booking).toMatchObject({ status: 'cancelled', cancelReason: 'Sick' });
    // cancelled is final
    expect(
      (await request(app).post(`/api/bookings/${future.id}/accept`).set(auth(token))).status,
    ).toBe(409);

    const past = await makeBooking(user.id, -2 * H, 'confirmed');
    const done = await request(app).post(`/api/bookings/${past.id}/complete`).set(auth(token));
    expect(done.body.booking.status).toBe('completed');
    expect(done.body.booking.history.map((h: { status: string }) => h.status)).toEqual([
      'completed',
    ]);
  });
});

describe('booking lists and ownership', () => {
  it('splits bookings into requests, upcoming and past tabs', async () => {
    const { token, user } = await registerUser(app);
    await makeBooking(user.id, 2 * H); // request
    await makeBooking(user.id, -2 * H); // expired request (requests tab within 24h, and past)
    await makeBooking(user.id, 3 * H, 'confirmed'); // upcoming
    await makeBooking(user.id, -3 * H, 'completed'); // past
    await makeBooking(user.id, 5 * H, 'declined'); // past

    const get = (tab: string) => request(app).get(`/api/bookings?tab=${tab}`).set(auth(token));
    const requests = (await get('requests')).body.items;
    expect(requests.map((b: { displayStatus: string }) => b.displayStatus).sort()).toEqual([
      'expired',
      'requested',
    ]);
    expect((await get('upcoming')).body.items).toHaveLength(1);
    const past = (await get('past')).body;
    expect(past.items.map((b: { displayStatus: string }) => b.displayStatus).sort()).toEqual([
      'completed',
      'declined',
      'expired',
    ]);
    expect(past.hasMore).toBe(false);
  });

  it('paginates past bookings 20 at a time', async () => {
    const { token, user } = await registerUser(app);
    for (let i = 0; i < 23; i++) await makeBooking(user.id, -(i + 1) * H, 'completed');
    const p1 = await request(app).get('/api/bookings?tab=past&page=1').set(auth(token));
    expect(p1.body.items).toHaveLength(20);
    expect(p1.body.hasMore).toBe(true);
    const p2 = await request(app).get('/api/bookings?tab=past&page=2').set(auth(token));
    expect(p2.body.items).toHaveLength(3);
    expect(p2.body.hasMore).toBe(false);
  });

  it('summarises counts and earnings', async () => {
    const { token, user } = await registerUser(app);
    await makeBooking(user.id, 2 * H);
    await makeBooking(user.id, 3 * H, 'confirmed');
    await makeBooking(user.id, -3 * H, 'cancelled');
    const res = await request(app).get('/api/bookings/summary').set(auth(token));
    expect(res.body).toMatchObject({
      pending: 1,
      upcoming: 1,
      upcomingWeek: 1,
      totalCalls: 1,
      callTypes: 0,
    });
    expect(res.body.earningsThisMonth).toBeGreaterThanOrEqual(0);
  });

  it('returns the next call within 15 minutes or in progress', async () => {
    const { token, user } = await registerUser(app);
    expect((await request(app).get('/api/bookings/next').set(auth(token))).body.booking).toBeNull();
    await makeBooking(user.id, 60 * 60_000, 'confirmed');
    expect((await request(app).get('/api/bookings/next').set(auth(token))).body.booking).toBeNull();
    const soon = await makeBooking(user.id, 8 * 60_000, 'confirmed');
    expect((await request(app).get('/api/bookings/next').set(auth(token))).body.booking.id).toBe(
      soon.id,
    );
  });

  it("never lets one creator read or change another's bookings", async () => {
    const a = await registerUser(app, 'a@example.com');
    const b = await registerUser(app, 'b@example.com');
    const booking = await makeBooking(a.user.id, 24 * H);
    expect((await request(app).get(`/api/bookings/${booking.id}`).set(auth(b.token))).status).toBe(
      403,
    );
    expect(
      (await request(app).post(`/api/bookings/${booking.id}/accept`).set(auth(b.token))).status,
    ).toBe(403);
    expect(
      (
        await request(app)
          .post(`/api/bookings/${booking.id}/decline`)
          .set(auth(b.token))
          .send({ reason: 'other' })
      ).status,
    ).toBe(403);
    expect(
      (await request(app).get('/api/bookings?tab=requests').set(auth(b.token))).body.items,
    ).toHaveLength(0);
    expect((await request(app).get(`/api/bookings/${booking.id}`).set(auth(a.token))).status).toBe(
      200,
    );
    expect((await request(app).get('/api/bookings/not-an-id').set(auth(a.token))).status).toBe(404);
  });
});

describe('cancel all calls', () => {
  it("cancels only the creator's own confirmed future calls", async () => {
    const { token, user } = await registerUser(app, 'aanya@example.com');
    const other = await registerUser(app, 'rohan@example.com');
    const mine = [
      await makeBooking(user.id, 24 * H, 'confirmed'),
      await makeBooking(user.id, 48 * H, 'confirmed'),
    ];
    const request_ = await makeBooking(user.id, 30 * H, 'requested');
    const started = await makeBooking(user.id, -10 * 60_000, 'confirmed'); // in progress
    const past = await makeBooking(user.id, -48 * H, 'completed');
    const theirs = await makeBooking(other.user.id, 24 * H, 'confirmed');

    const res = await request(app)
      .post('/api/bookings/cancel-all')
      .set(auth(token))
      .send({ reason: 'Unwell, clearing my week' });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ cancelled: 2 });

    const statusOf = async (id: string) => (await Booking.findById(id))!;
    for (const b of mine) {
      const s = await statusOf(b.id);
      expect(s.status).toBe('cancelled');
      expect(s.cancelReason).toBe('Unwell, clearing my week');
      expect(s.cancelledBy).toBe('creator');
    }
    expect((await statusOf(request_.id)).status).toBe('requested');
    expect((await statusOf(started.id)).status).toBe('confirmed');
    expect((await statusOf(past.id)).status).toBe('completed');
    expect((await statusOf(theirs.id)).status).toBe('confirmed');

    // Nothing left to cancel
    const again = await request(app)
      .post('/api/bookings/cancel-all')
      .set(auth(token))
      .send({ reason: 'Again' });
    expect(again.body).toEqual({ cancelled: 0 });
  });

  it('limits to one day in the creator’s time zone when a date is given', async () => {
    const { token, user } = await registerUser(app);
    const day1 = await makeBooking(user.id, 24 * H, 'confirmed');
    const day3 = await makeBooking(user.id, 72 * H, 'confirmed');
    const date = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(
      day1.startAt,
    );
    const res = await request(app)
      .post('/api/bookings/cancel-all')
      .set(auth(token))
      .send({ date, reason: 'Doctor appointment' });
    expect(res.body).toEqual({ cancelled: 1 });
    expect((await Booking.findById(day1.id))!.status).toBe('cancelled');
    expect((await Booking.findById(day3.id))!.status).toBe('confirmed');
  });

  it('requires a reason and auth, and validates the date', async () => {
    const { token } = await registerUser(app);
    const noReason = await request(app).post('/api/bookings/cancel-all').set(auth(token)).send({});
    expect(noReason.status).toBe(400);
    expect(noReason.body.error.details.fields).toHaveProperty('reason');
    const badDate = await request(app)
      .post('/api/bookings/cancel-all')
      .set(auth(token))
      .send({ reason: 'x', date: '19-12-2026' });
    expect(badDate.status).toBe(400);
    expect((await request(app).post('/api/bookings/cancel-all').send({ reason: 'x' })).status).toBe(
      401,
    );
  });
});
