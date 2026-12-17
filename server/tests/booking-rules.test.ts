import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { DateTime } from 'luxon';
import { makeApp, registerUser } from './helpers';
import { DEFAULT_RULES, type BookingRules } from '../src/lib/slots';

const app = makeApp();
const auth = (t: string) => ({ Authorization: `Bearer ${t}` });
const TZ = 'Asia/Kolkata';

const weekdays = (ranges = [{ start: '10:00', end: '13:00' }]) =>
  Array.from({ length: 7 }, (_, day) => ({
    day,
    enabled: day < 5,
    slots: day < 5 ? ranges : [],
  }));

/** Onboarded creator "aanya", Mon–Fri 10:00–13:00 IST, one 30 min call type, given rules */
async function creator(rules: Partial<BookingRules> = {}) {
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
  const saved = await request(app)
    .put('/api/availability')
    .set(auth(token))
    .send({
      timezone: TZ,
      rules: { ...DEFAULT_RULES, minNoticeHours: 1, bufferAfterMin: 0, ...rules },
      weekly: weekdays(),
      unavailable: [],
    });
  expect(saved.status).toBe(200);
  return { token, callTypeId: ct.body.callType.id as string };
}

/** A weekday at least `ahead` days from now, as YYYY-MM-DD in IST */
function weekday(ahead = 3) {
  let d = DateTime.now().setZone(TZ).plus({ days: ahead });
  while (d.weekday > 5) d = d.plus({ days: 1 });
  return d.toISODate()!;
}

const guest = {
  name: 'Kabir Singh',
  email: 'kabir@example.com',
  company: 'Northwind',
  note: 'We would like to discuss a winter campaign collaboration.',
};

const slotsOn = async (callTypeId: string, date: string) =>
  (await request(app).get(`/api/public/aanya/slots?callTypeId=${callTypeId}&date=${date}`))
    .body as { startAt: string }[];

const book = (callTypeId: string, startAt: string, g: Partial<typeof guest> = {}) =>
  request(app)
    .post('/api/public/aanya/bookings')
    .send({ callTypeId, startAt, guest: { ...guest, ...g } });

describe('booking rules: settings', () => {
  it('returns default rules on first read', async () => {
    const { token } = await registerUser(app);
    const res = await request(app).get('/api/availability').set(auth(token));
    expect(res.body.availability.rules).toEqual(DEFAULT_RULES);
  });

  it('validates every rule with per-field details', async () => {
    const { token } = await registerUser(app);
    const send = (rules: Record<string, unknown>) =>
      request(app)
        .put('/api/availability')
        .set(auth(token))
        .send({
          timezone: TZ,
          rules: { ...DEFAULT_RULES, ...rules },
          weekly: weekdays(),
          unavailable: [],
        });

    const cases: [Record<string, unknown>, string][] = [
      [{ minNoticeHours: 3 }, 'rules.minNoticeHours'],
      [{ bookingWindowDays: 45 }, 'rules.bookingWindowDays'],
      [{ bufferBeforeMin: 7 }, 'rules.bufferBeforeMin'],
      [{ bufferAfterMin: 60 }, 'rules.bufferAfterMin'],
      [{ maxCallsPerDay: 0 }, 'rules.maxCallsPerDay'],
      [{ maxCallsPerDay: 21 }, 'rules.maxCallsPerDay'],
      [{ slotIntervalMin: 20 }, 'rules.slotIntervalMin'],
      [{ cancelCutoffHours: 3 }, 'rules.cancelCutoffHours'],
      [{ noteMinLength: 201 }, 'rules.noteMinLength'],
      [{ autoAccept: 'yes' }, 'rules.autoAccept'],
    ];
    for (const [rules, field] of cases) {
      const res = await send(rules);
      expect(res.status, field).toBe(400);
      expect(Object.keys(res.body.error.details.fields), field).toContain(field);
    }
    const ok = await send({ maxCallsPerDay: 20, slotIntervalMin: 15, noteMinLength: 0 });
    expect(ok.status).toBe(200);
    expect(ok.body.availability.rules).toMatchObject({ maxCallsPerDay: 20, slotIntervalMin: 15 });
  });

  it('rejects buffers that make a call type too long for every weekly range', async () => {
    const { token } = await creator();
    await request(app)
      .post('/api/call-types')
      .set(auth(token))
      .send({ title: 'Deep dive', durationMin: 45, priceInr: 3000, mode: 'video' });
    const res = await request(app)
      .put('/api/availability')
      .set(auth(token))
      .send({
        timezone: TZ,
        rules: { ...DEFAULT_RULES, bufferBeforeMin: 10, bufferAfterMin: 10 },
        weekly: weekdays([{ start: '10:00', end: '11:00' }]),
        unavailable: [],
      });
    expect(res.status).toBe(400);
    expect(res.body.error.details.fields['rules.bufferAfterMin']).toMatch(
      /"Deep dive" \(45 min\) plus 20 min of buffers doesn't fit/,
    );
  });
});

describe('booking rules: public booking', () => {
  it('notice and window: times outside them are 400 OUTSIDE_BOOKING_RULES', async () => {
    const { callTypeId } = await creator({ bookingWindowDays: 7 });
    const far = weekday(10);
    expect(await slotsOn(callTypeId, far)).toEqual([]);
    const startAt = DateTime.fromISO(`${far}T10:00`, { zone: TZ }).toUTC().toISO()!;
    const res = await book(callTypeId, startAt);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('OUTSIDE_BOOKING_RULES');

    const near = weekday(3);
    const [slot] = await slotsOn(callTypeId, near);
    expect((await book(callTypeId, slot.startAt)).status).toBe(201);
  });

  it('buffers: a new booking removes the neighbouring slot', async () => {
    const { callTypeId } = await creator({ bufferAfterMin: 15 });
    const date = weekday();
    const before = await slotsOn(callTypeId, date);
    expect(before).toHaveLength(6);
    await book(callTypeId, before[2].startAt); // 11:00–11:30
    const after = (await slotsOn(callTypeId, date)).map((s) =>
      DateTime.fromISO(s.startAt).setZone(TZ).toFormat('HH:mm'),
    );
    // 10:30 would end with no gap before 11:00; 11:30 starts inside the 15 min after it
    expect(after).toEqual(['10:00', '12:00', '12:30']);
  });

  it('maximum calls per day: the day shows as fully booked', async () => {
    const { callTypeId } = await creator({ maxCallsPerDay: 1 });
    const date = weekday();
    const [first, second] = await slotsOn(callTypeId, date);
    expect((await book(callTypeId, first.startAt)).status).toBe(201);
    expect(await slotsOn(callTypeId, date)).toEqual([]);

    const days = await request(app).get(
      `/api/public/aanya/days?callTypeId=${callTypeId}&from=${date}&days=1`,
    );
    expect(days.body.days[0]).toMatchObject({ date, available: false, fullyBooked: true });

    const again = await book(callTypeId, second.startAt, { email: 'other@example.com' });
    expect(again.status).toBe(409);
    expect(again.body.error.code).toBe('SLOT_TAKEN');
  });

  it('slot interval: offers the interval steps and accepts them', async () => {
    const { callTypeId } = await creator({ slotIntervalMin: 15 });
    const slots = await slotsOn(callTypeId, weekday());
    expect(slots).toHaveLength(11);
    expect((await book(callTypeId, slots[1].startAt)).status).toBe(201); // 10:15
  });

  it('auto-accept: creates a confirmed call with a meeting link', async () => {
    const { token, callTypeId } = await creator({ autoAccept: true });
    const profile = await request(app).get('/api/public/aanya');
    expect(profile.body.bookingForm.autoAccept).toBe(true);
    const [slot] = await slotsOn(callTypeId, weekday());
    const res = await book(callTypeId, slot.startAt);
    expect(res.status).toBe(201);
    expect(res.body.booking.status).toBe('confirmed');

    const upcoming = await request(app).get('/api/bookings?tab=upcoming').set(auth(token));
    expect(upcoming.body.items).toHaveLength(1);
    expect(upcoming.body.items[0].meetingUrl).toMatch(/^https:\/\/meet\.jit\.si\/slotly-/);
    const requests = await request(app).get('/api/bookings?tab=requests').set(auth(token));
    expect(requests.body.items).toHaveLength(0);
  });

  it('review mode (default): creates a request', async () => {
    const { callTypeId } = await creator();
    const [slot] = await slotsOn(callTypeId, weekday());
    expect((await book(callTypeId, slot.startAt)).body.booking.status).toBe('requested');
  });

  it('guest form: enforces required company and the note rules', async () => {
    const { callTypeId } = await creator({
      requireCompany: true,
      requireNote: true,
      noteMinLength: 40,
    });
    const [slot] = await slotsOn(callTypeId, weekday());
    const noCompany = await book(callTypeId, slot.startAt, { company: '' });
    expect(noCompany.status).toBe(400);
    expect(noCompany.body.error.details.fields).toHaveProperty('guest.company');
    const shortNote = await book(callTypeId, slot.startAt, { note: 'Too short for this creator' });
    expect(shortNote.body.error.details.fields['guest.note']).toBe(
      'Tell them a bit more (at least 40 characters)',
    );
    expect((await book(callTypeId, slot.startAt, { note: 'x'.repeat(40) })).status).toBe(201);
  });

  it('guest form: an optional note may be empty', async () => {
    const { callTypeId } = await creator({ requireNote: false });
    const [slot] = await slotsOn(callTypeId, weekday());
    expect((await book(callTypeId, slot.startAt, { note: '', company: '' })).status).toBe(201);
  });
});
