import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { DEFAULT_RULES } from '../src/lib/slots';
import { makeApp, registerUser } from './helpers';

const app = makeApp();
const auth = (t: string) => ({ Authorization: `Bearer ${t}` });

function week(
  overrides: Record<number, { enabled: boolean; slots: { start: string; end: string }[] }> = {},
) {
  return Array.from(
    { length: 7 },
    (_, day) => overrides[day] ?? { day, enabled: false, slots: [] },
  ).map((d, day) => ({
    day,
    ...d,
  }));
}

describe('availability', () => {
  it('creates defaults on first read (Mon–Fri, two ranges)', async () => {
    const { token } = await registerUser(app);
    const res = await request(app).get('/api/availability').set(auth(token));
    expect(res.status).toBe(200);
    const a = res.body.availability;
    expect(a.timezone).toBe('Asia/Kolkata');
    expect(a.weekly).toHaveLength(7);
    expect(a.weekly[0]).toEqual({
      day: 0,
      enabled: true,
      slots: [
        { start: '10:00', end: '13:00' },
        { start: '14:00', end: '18:00' },
      ],
    });
    expect(a.weekly[5]).toMatchObject({ enabled: false, slots: [] });
  });

  it('saves valid availability and syncs the user time zone', async () => {
    const { token } = await registerUser(app);
    const res = await request(app)
      .put('/api/availability')
      .set(auth(token))
      .send({
        timezone: 'Europe/London',
        rules: { ...DEFAULT_RULES, minNoticeHours: 12 },
        weekly: week({
          2: {
            enabled: true,
            slots: [
              { start: '14:00', end: '15:00' },
              { start: '09:00', end: '10:00' },
            ],
          },
        }),
        unavailable: [{ from: '2027-01-10', to: '2027-01-12', reason: 'Travelling' }],
      });
    expect(res.status).toBe(200);
    expect(res.body.availability.weekly[2].slots[0].start).toBe('09:00'); // sorted
    expect(res.body.availability.unavailable[0]).toMatchObject({
      from: '2027-01-10',
      reason: 'Travelling',
    });
    const me = await request(app).get('/api/me').set(auth(token));
    expect(me.body.user.timezone).toBe('Europe/London');
  });

  it.each([
    [
      'end before start',
      { 0: { enabled: true, slots: [{ start: '13:00', end: '10:00' }] } },
      'End time must be after start time',
    ],
    [
      'overlapping ranges',
      {
        0: {
          enabled: true,
          slots: [
            { start: '10:00', end: '13:00' },
            { start: '12:00', end: '14:00' },
          ],
        },
      },
      'Time ranges overlap',
    ],
    [
      'bad time format',
      { 0: { enabled: true, slots: [{ start: '9am', end: '10:00' }] } },
      'Use HH:mm',
    ],
  ])('rejects %s', async (_label, overrides, message) => {
    const { token } = await registerUser(app);
    const res = await request(app)
      .put('/api/availability')
      .set(auth(token))
      .send({
        timezone: 'Asia/Kolkata',
        rules: { ...DEFAULT_RULES, minNoticeHours: 4 },
        weekly: week(overrides),
        unavailable: [],
      });
    expect(res.status).toBe(400);
    expect(Object.values(res.body.error.details.fields)).toContain(message);
  });

  it('rejects from > to, unknown time zones and odd notice values', async () => {
    const { token } = await registerUser(app);
    const send = (body: object) =>
      request(app)
        .put('/api/availability')
        .set(auth(token))
        .send({
          timezone: 'Asia/Kolkata',
          rules: { ...DEFAULT_RULES, minNoticeHours: 4 },
          weekly: week(),
          unavailable: [],
          ...body,
        });
    expect((await send({ unavailable: [{ from: '2027-01-12', to: '2027-01-10' }] })).status).toBe(
      400,
    );
    expect((await send({ timezone: 'Mars/Olympus' })).status).toBe(400);
    expect((await send({ rules: { ...DEFAULT_RULES, minNoticeHours: 3 } })).status).toBe(400);
    expect((await send({ weekly: week().slice(0, 6) })).status).toBe(400);
  });

  it('requires auth', async () => {
    expect((await request(app).get('/api/availability')).status).toBe(401);
  });
});

describe('call types', () => {
  const body = {
    title: '1:1 Strategy call',
    description: 'Plan',
    durationMin: 30,
    priceInr: 1500,
    mode: 'video',
  };

  it('creates, lists, updates and deletes', async () => {
    const { token } = await registerUser(app);
    const created = await request(app).post('/api/call-types').set(auth(token)).send(body);
    expect(created.status).toBe(201);
    const id = created.body.callType.id;
    expect(created.body.callType).toMatchObject({ ...body, active: true });

    const patched = await request(app)
      .patch(`/api/call-types/${id}`)
      .set(auth(token))
      .send({ active: false, priceInr: 0 });
    expect(patched.body.callType).toMatchObject({ active: false, priceInr: 0 });

    const list = await request(app).get('/api/call-types').set(auth(token));
    expect(list.body.callTypes).toHaveLength(1);

    await request(app).delete(`/api/call-types/${id}`).set(auth(token)).expect(200);
    expect(
      (await request(app).get('/api/call-types').set(auth(token))).body.callTypes,
    ).toHaveLength(0);
  });

  it('validates input', async () => {
    const { token } = await registerUser(app);
    const res = await request(app)
      .post('/api/call-types')
      .set(auth(token))
      .send({ title: 'x', durationMin: 2, priceInr: -5, mode: 'fax' });
    expect(res.status).toBe(400);
    expect(Object.keys(res.body.error.details.fields).sort()).toEqual([
      'durationMin',
      'mode',
      'priceInr',
      'title',
    ]);
  });

  it("forbids editing someone else's call type", async () => {
    const a = await registerUser(app, 'a@example.com');
    const b = await registerUser(app, 'b@example.com');
    const created = await request(app).post('/api/call-types').set(auth(a.token)).send(body);
    const id = created.body.callType.id;
    expect(
      (await request(app).patch(`/api/call-types/${id}`).set(auth(b.token)).send({ priceInr: 1 }))
        .status,
    ).toBe(403);
    expect((await request(app).delete(`/api/call-types/${id}`).set(auth(b.token))).status).toBe(
      403,
    );
  });
});
