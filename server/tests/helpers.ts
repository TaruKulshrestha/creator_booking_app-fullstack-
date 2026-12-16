import request from 'supertest';
import { createApp } from '../src/app';

export const makeApp = (opts?: Parameters<typeof createApp>[0]) => createApp(opts);

/** Extract the refresh cookie ("slotly_rt=...") from a response. */
export function refreshCookie(res: request.Response): string | undefined {
  const raw = res.headers['set-cookie'] as unknown as string[] | undefined;
  return raw?.find((c) => c.startsWith('slotly_rt='))?.split(';')[0];
}

export async function registerUser(
  app: ReturnType<typeof createApp>,
  email = 'aanya@example.com',
  password = 'Secret123',
) {
  const res = await request(app).post('/api/auth/register').send({ email, password });
  return {
    res,
    token: res.body.accessToken as string,
    cookie: refreshCookie(res)!,
    user: res.body.user,
  };
}
