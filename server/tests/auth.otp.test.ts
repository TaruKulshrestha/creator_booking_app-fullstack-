import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { makeApp } from './helpers';
import { Otp } from '../src/models/Otp';

const PHONE = '+919876543210';

describe('phone OTP auth', () => {
  const app = makeApp();

  it('validates the phone number', async () => {
    const res = await request(app).post('/api/auth/otp/send').send({ phone: '+91 12345' });
    expect(res.status).toBe(400);
    expect(res.body.error.message).toBe('Enter a valid phone number');
  });

  it('sends a code (returned in demo mode) and stores only a hash', async () => {
    const res = await request(app).post('/api/auth/otp/send').send({ phone: '+91 98765 43210' });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ sent: true, expiresInSec: 600 });
    expect(res.body.demoCode).toMatch(/^\d{6}$/);
    const otp = await Otp.findOne({ target: PHONE });
    expect(otp?.codeHash).not.toContain(res.body.demoCode);
  });

  it('blocks resending within 30 seconds', async () => {
    await request(app).post('/api/auth/otp/send').send({ phone: PHONE });
    const res = await request(app).post('/api/auth/otp/send').send({ phone: PHONE });
    expect(res.status).toBe(429);
    expect(res.body.error.code).toBe('OTP_COOLDOWN');
    expect(res.body.error.details.retryAfterSec).toBeGreaterThan(0);
  });

  it('verifies a correct code, creating the account once', async () => {
    const send = await request(app).post('/api/auth/otp/send').send({ phone: PHONE });
    const first = await request(app)
      .post('/api/auth/otp/verify')
      .send({ phone: PHONE, code: send.body.demoCode });
    expect(first.status).toBe(200);
    expect(first.body.isNew).toBe(true);
    expect(first.body.user).toMatchObject({ phone: PHONE, hasPassword: false });

    // code is single use
    const reuse = await request(app)
      .post('/api/auth/otp/verify')
      .send({ phone: PHONE, code: send.body.demoCode });
    expect(reuse.body.error.code).toBe('CODE_EXPIRED');

    await Otp.collection.updateMany({}, { $set: { createdAt: new Date(Date.now() - 60_000) } });
    const send2 = await request(app).post('/api/auth/otp/send').send({ phone: PHONE });
    const second = await request(app)
      .post('/api/auth/otp/verify')
      .send({ phone: PHONE, code: send2.body.demoCode });
    expect(second.body.isNew).toBe(false);
    expect(second.body.user.id).toBe(first.body.user.id);
  });

  it('counts wrong codes down and expires after 5', async () => {
    const send = await request(app).post('/api/auth/otp/send').send({ phone: PHONE });
    const wrong = send.body.demoCode === '000000' ? '111111' : '000000';
    const left: number[] = [];
    for (let i = 0; i < 4; i++) {
      const res = await request(app)
        .post('/api/auth/otp/verify')
        .send({ phone: PHONE, code: wrong });
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('INCORRECT_CODE');
      left.push(res.body.error.details.attemptsLeft);
    }
    expect(left).toEqual([4, 3, 2, 1]);
    const fifth = await request(app)
      .post('/api/auth/otp/verify')
      .send({ phone: PHONE, code: wrong });
    expect(fifth.body.error.code).toBe('CODE_EXPIRED');
    // even the right code no longer works
    const right = await request(app)
      .post('/api/auth/otp/verify')
      .send({ phone: PHONE, code: send.body.demoCode });
    expect(right.body.error.code).toBe('CODE_EXPIRED');
  });

  it('rejects an expired code', async () => {
    const send = await request(app).post('/api/auth/otp/send').send({ phone: PHONE });
    await Otp.updateMany({}, { $set: { expiresAt: new Date(Date.now() - 1000) } });
    const res = await request(app)
      .post('/api/auth/otp/verify')
      .send({ phone: PHONE, code: send.body.demoCode });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('CODE_EXPIRED');
    expect(res.body.error.message).toBe('Code expired, request a new one');
  });

  it('limits to 5 codes per hour', async () => {
    for (let i = 0; i < 5; i++) {
      await Otp.collection.updateMany(
        {},
        { $set: { createdAt: new Date(Date.now() - 31_000 * (i + 1)) } },
      );
      const res = await request(app).post('/api/auth/otp/send').send({ phone: PHONE });
      expect(res.status).toBe(200);
    }
    await Otp.collection.updateMany({}, { $set: { createdAt: new Date(Date.now() - 40_000) } });
    const res = await request(app).post('/api/auth/otp/send').send({ phone: PHONE });
    expect(res.status).toBe(429);
    expect(res.body.error.code).toBe('TOO_MANY_REQUESTS');
  });
});
