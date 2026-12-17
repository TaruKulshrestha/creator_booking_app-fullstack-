import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { makeApp, registerUser } from './helpers';

// Smallest valid PNG (1x1)
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);

describe('profile', () => {
  const app = makeApp();
  const auth = (t: string) => ({ Authorization: `Bearer ${t}` });

  it('updates the profile and normalises the username', async () => {
    const { token } = await registerUser(app);
    const res = await request(app)
      .patch('/api/me/profile')
      .set(auth(token))
      .send({
        name: 'Aanya Kapoor',
        username: 'Aanya_K',
        bio: 'Hi',
        category: 'Coach',
        theme: { accent: '#059669' },
      });
    expect(res.status).toBe(200);
    expect(res.body.user).toMatchObject({
      name: 'Aanya Kapoor',
      username: 'aanya_k',
      category: 'Coach',
      theme: { accent: '#059669' },
    });
  });

  it('validates fields', async () => {
    const { token } = await registerUser(app);
    const res = await request(app)
      .patch('/api/me/profile')
      .set(auth(token))
      .send({ name: 'A', username: 'no spaces', bio: 'x'.repeat(161), category: 'Wizard' });
    expect(res.status).toBe(400);
    expect(Object.keys(res.body.error.details.fields).sort()).toEqual([
      'bio',
      'category',
      'name',
      'username',
    ]);
  });

  it('rejects a taken username with two available suggestions', async () => {
    const a = await registerUser(app, 'a@example.com');
    const b = await registerUser(app, 'b@example.com');
    await request(app)
      .patch('/api/me/profile')
      .set(auth(a.token))
      .send({ username: 'aanya' })
      .expect(200);

    const res = await request(app)
      .patch('/api/me/profile')
      .set(auth(b.token))
      .send({ username: 'aanya' });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('USERNAME_TAKEN');
    const suggestions: string[] = res.body.error.details.suggestions;
    expect(suggestions).toHaveLength(2);
    suggestions.forEach((s) => expect(s).toMatch(/^aanya[a-z0-9_]+$/));

    // keeping your own username is fine
    await request(app)
      .patch('/api/me/profile')
      .set(auth(a.token))
      .send({ username: 'aanya' })
      .expect(200);
  });

  it('reports availability, including reserved names', async () => {
    const a = await registerUser(app);
    await request(app).patch('/api/me/profile').set(auth(a.token)).send({ username: 'kabir' });
    expect((await request(app).get('/api/usernames/kabir/available')).body).toMatchObject({
      available: false,
      reason: 'taken',
    });
    expect((await request(app).get('/api/usernames/dashboard/available')).body).toMatchObject({
      available: false,
      reason: 'reserved',
    });
    expect((await request(app).get('/api/usernames/ab/available')).body).toMatchObject({
      available: false,
      reason: 'invalid',
    });
    expect((await request(app).get('/api/usernames/free_name/available')).body).toEqual({
      available: true,
      suggestions: [],
    });
  });

  it('uploads an avatar image and rejects non-images and large files', async () => {
    const { token } = await registerUser(app);
    const ok = await request(app)
      .post('/api/me/avatar')
      .set(auth(token))
      .attach('avatar', PNG, { filename: 'a.png', contentType: 'image/png' });
    expect(ok.status).toBe(200);
    expect(ok.body.avatarUrl).toMatch(/^\/uploads\/avatars\/.+\.png$/);
    const served = await request(app).get(ok.body.avatarUrl);
    expect(served.status).toBe(200);

    const fake = await request(app)
      .post('/api/me/avatar')
      .set(auth(token))
      .attach('avatar', Buffer.from('not really an image at all'), {
        filename: 'x.png',
        contentType: 'image/png',
      });
    expect(fake.status).toBe(400);
    expect(fake.body.error.code).toBe('INVALID_FILE');

    const big = await request(app)
      .post('/api/me/avatar')
      .set(auth(token))
      .attach('avatar', Buffer.alloc(5 * 1024 * 1024 + 10), {
        filename: 'big.png',
        contentType: 'image/png',
      });
    expect(big.status).toBe(413);
    expect(big.body.error.code).toBe('FILE_TOO_LARGE');
  });

  it('completes onboarding only with a name and username', async () => {
    const { token } = await registerUser(app);
    const early = await request(app).post('/api/me/complete-onboarding').set(auth(token));
    expect(early.status).toBe(400);
    expect(early.body.error.code).toBe('PROFILE_INCOMPLETE');
    await request(app)
      .patch('/api/me/profile')
      .set(auth(token))
      .send({ name: 'Aanya', username: 'aanya' });
    const res = await request(app).post('/api/me/complete-onboarding').set(auth(token));
    expect(res.status).toBe(200);
    expect(res.body.user.onboarded).toBe(true);
  });
});
