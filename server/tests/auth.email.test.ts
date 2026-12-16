import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { makeApp, refreshCookie, registerUser } from './helpers';
import { User } from '../src/models/User';

describe('email auth', () => {
  const app = makeApp();

  it('check-email reports whether an account exists', async () => {
    let res = await request(app).post('/api/auth/check-email').send({ email: 'new@example.com' });
    expect(res.body).toEqual({ exists: false });
    await registerUser(app, 'new@example.com');
    res = await request(app).post('/api/auth/check-email').send({ email: 'NEW@example.com ' });
    expect(res.body).toEqual({ exists: true });
  });

  it('rejects an invalid email', async () => {
    const res = await request(app).post('/api/auth/check-email').send({ email: 'nope' });
    expect(res.status).toBe(400);
    expect(res.body.error.message).toBe('Enter a valid email address');
  });

  it('registers, sets an httpOnly refresh cookie and never returns the hash', async () => {
    const { res, user } = await registerUser(app);
    expect(res.status).toBe(201);
    expect(res.body.accessToken).toBeTruthy();
    expect(user).toMatchObject({ email: 'aanya@example.com', onboarded: false, hasPassword: true });
    expect(JSON.stringify(res.body)).not.toContain('passwordHash');
    const cookie = (res.headers['set-cookie'] as unknown as string[]).join(';');
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Lax/i);
    expect(cookie).toMatch(/Path=\/api\/auth/);
    const stored = await User.findOne({ email: 'aanya@example.com' }).select('+passwordHash');
    expect(stored?.passwordHash).toMatch(/^\$2[aby]\$/);
  });

  it('rejects weak passwords and duplicate emails', async () => {
    let res = await request(app)
      .post('/api/auth/register')
      .send({ email: 'a@b.co', password: 'short1' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('WEAK_PASSWORD');
    res = await request(app)
      .post('/api/auth/register')
      .send({ email: 'a@b.co', password: 'nonumbers' });
    expect(res.body.error.code).toBe('WEAK_PASSWORD');
    await registerUser(app, 'a@b.co');
    res = await request(app)
      .post('/api/auth/register')
      .send({ email: 'a@b.co', password: 'Secret123' });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('EMAIL_TAKEN');
  });

  it('logs in with the right password and rejects a wrong one', async () => {
    await registerUser(app, 'login@example.com');
    const ok = await request(app)
      .post('/api/auth/login')
      .send({ email: 'login@example.com', password: 'Secret123' });
    expect(ok.status).toBe(200);
    expect(ok.body.user.email).toBe('login@example.com');
    expect(refreshCookie(ok)).toBeTruthy();

    const bad = await request(app)
      .post('/api/auth/login')
      .send({ email: 'login@example.com', password: 'Wrong123' });
    expect(bad.status).toBe(401);
    expect(bad.body.error.code).toBe('INCORRECT_PASSWORD');
  });

  it('locks login after 5 failures in 15 minutes', async () => {
    const fresh = makeApp();
    await registerUser(fresh, 'lock@example.com');
    for (let i = 0; i < 5; i++) {
      const res = await request(fresh)
        .post('/api/auth/login')
        .send({ email: 'lock@example.com', password: 'Wrong123' });
      expect(res.status).toBe(401);
    }
    const res = await request(fresh)
      .post('/api/auth/login')
      .send({ email: 'lock@example.com', password: 'Secret123' });
    expect(res.status).toBe(429);
    expect(res.body.error.message).toBe('Too many attempts, try again later');
  });

  it('GET /me requires a valid bearer token', async () => {
    const { token } = await registerUser(app, 'me@example.com');
    expect((await request(app).get('/api/me')).status).toBe(401);
    expect((await request(app).get('/api/me').set('Authorization', 'Bearer junk')).status).toBe(
      401,
    );
    const res = await request(app).get('/api/me').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe('me@example.com');
  });
});

describe('sessions', () => {
  const app = makeApp();

  it('rotates the refresh token on every refresh', async () => {
    const { cookie } = await registerUser(app);
    const r1 = await request(app).post('/api/auth/refresh').set('Cookie', cookie);
    expect(r1.status).toBe(200);
    expect(r1.body.accessToken).toBeTruthy();
    const next = refreshCookie(r1)!;
    expect(next).toBeTruthy();
    expect(next).not.toBe(cookie);

    // the old token is single use
    const reuse = await request(app).post('/api/auth/refresh').set('Cookie', cookie);
    expect(reuse.status).toBe(401);

    const r2 = await request(app).post('/api/auth/refresh').set('Cookie', next);
    expect(r2.status).toBe(200);
  });

  it('refresh without a cookie is 401', async () => {
    const res = await request(app).post('/api/auth/refresh');
    expect(res.status).toBe(401);
  });

  it('logout revokes the current refresh token', async () => {
    const { cookie } = await registerUser(app);
    const out = await request(app).post('/api/auth/logout').set('Cookie', cookie);
    expect(out.status).toBe(200);
    expect((await request(app).post('/api/auth/refresh').set('Cookie', cookie)).status).toBe(401);
  });

  it('logout-all revokes every device', async () => {
    const { cookie: deviceA, token } = await registerUser(app);
    const login = await request(app)
      .post('/api/auth/login')
      .send({ email: 'aanya@example.com', password: 'Secret123' });
    const deviceB = refreshCookie(login)!;
    const res = await request(app)
      .post('/api/auth/logout-all')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect((await request(app).post('/api/auth/refresh').set('Cookie', deviceA)).status).toBe(401);
    expect((await request(app).post('/api/auth/refresh').set('Cookie', deviceB)).status).toBe(401);
  });
});

describe('password reset', () => {
  const app = makeApp();

  it('always answers 200, and only real accounts get a link', async () => {
    const none = await request(app)
      .post('/api/auth/forgot-password')
      .send({ email: 'ghost@example.com' });
    expect(none.status).toBe(200);
    expect(none.body).toEqual({ sent: true });

    await registerUser(app, 'reset@example.com');
    const res = await request(app)
      .post('/api/auth/forgot-password')
      .send({ email: 'reset@example.com' });
    expect(res.status).toBe(200);
    expect(res.body.demoLink).toMatch(/\/reset-password\?token=/);
  });

  it('resets the password once, signs in, and revokes old sessions', async () => {
    const { cookie: oldCookie } = await registerUser(app, 'reset@example.com');
    const fp = await request(app)
      .post('/api/auth/forgot-password')
      .send({ email: 'reset@example.com' });
    const token = new URL(fp.body.demoLink).searchParams.get('token')!;

    expect(
      (await request(app).post('/api/auth/reset-password/verify').send({ token })).body,
    ).toEqual({ valid: true });

    const weak = await request(app)
      .post('/api/auth/reset-password')
      .send({ token, password: 'weak' });
    expect(weak.body.error.code).toBe('WEAK_PASSWORD');

    const ok = await request(app)
      .post('/api/auth/reset-password')
      .send({ token, password: 'NewSecret9' });
    expect(ok.status).toBe(200);
    expect(ok.body.accessToken).toBeTruthy();

    const again = await request(app)
      .post('/api/auth/reset-password')
      .send({ token, password: 'NewSecret9' });
    expect(again.status).toBe(400);
    expect(again.body.error.code).toBe('INVALID_TOKEN');

    expect((await request(app).post('/api/auth/refresh').set('Cookie', oldCookie)).status).toBe(
      401,
    );
    const login = await request(app)
      .post('/api/auth/login')
      .send({ email: 'reset@example.com', password: 'NewSecret9' });
    expect(login.status).toBe(200);
  });

  it('rejects unknown tokens', async () => {
    const res = await request(app)
      .post('/api/auth/reset-password')
      .send({ token: 'nonsense-token-123', password: 'NewSecret9' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_TOKEN');
  });

  it('changes password with the current one', async () => {
    const { token } = await registerUser(app, 'cp@example.com');
    const bad = await request(app)
      .post('/api/auth/change-password')
      .set('Authorization', `Bearer ${token}`)
      .send({ currentPassword: 'nope1234', newPassword: 'Another99' });
    expect(bad.status).toBe(400);
    expect(bad.body.error.code).toBe('INCORRECT_PASSWORD');
    const ok = await request(app)
      .post('/api/auth/change-password')
      .set('Authorization', `Bearer ${token}`)
      .send({ currentPassword: 'Secret123', newPassword: 'Another99' });
    expect(ok.status).toBe(200);
  });
});
