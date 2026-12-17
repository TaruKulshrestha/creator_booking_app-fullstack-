import type { Session, User } from './types';

/** Error thrown for any non-2xx API response, mirroring `{ error: { code, message, details } }`. */
export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details?: Record<string, unknown>,
  ) {
    super(message);
  }
  /** Field-level messages from validation errors, if any */
  get fields(): Record<string, string> {
    return (this.details?.fields as Record<string, string>) ?? {};
  }
}

// The access token lives only in memory. The refresh token is an httpOnly cookie.
let accessToken: string | null = null;
type Listener = (session: Session | null) => void;
const listeners = new Set<Listener>();

export function getAccessToken() {
  return accessToken;
}

export function setAccessToken(token: string | null) {
  accessToken = token;
}

/** Notified whenever the session changes because of a refresh or an expired session. */
export function onSessionChange(fn: Listener) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
const emit = (s: Session | null) => listeners.forEach((l) => l(s));

export async function parse(res: Response) {
  const text = await res.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }
  if (!res.ok) {
    const err = (
      data as {
        error?: { code?: string; message?: string; details?: Record<string, unknown> };
      } | null
    )?.error;
    throw new ApiError(
      res.status,
      err?.code ?? (res.status >= 500 ? 'SERVER_ERROR' : 'REQUEST_FAILED'),
      err?.message ??
        (res.status >= 500 ? 'Something went wrong. Please try again.' : res.statusText),
      err?.details,
    );
  }
  return data;
}

let refreshing: Promise<Session | null> | null = null;

/**
 * Exchange the refresh cookie for a new access token (and rotated cookie).
 * Concurrent callers share one request so the single-use refresh token is never sent twice.
 */
export function refreshSession(): Promise<Session | null> {
  if (!refreshing) {
    refreshing = (async () => {
      try {
        const res = await fetch('/api/auth/refresh', {
          method: 'POST',
          credentials: 'same-origin',
        });
        if (res.status === 401) {
          accessToken = null;
          return null;
        }
        const session = (await parse(res)) as Session;
        accessToken = session.accessToken;
        emit(session);
        return session;
      } finally {
        refreshing = null;
      }
    })();
  }
  return refreshing;
}

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  signal?: AbortSignal;
  /** Send the bearer token and retry once after refreshing on 401 (default true) */
  auth?: boolean;
}

export async function api<T = unknown>(path: string, opts: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, signal, auth = true } = opts;
  const isForm = typeof FormData !== 'undefined' && body instanceof FormData;

  const send = () => {
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (body !== undefined && !isForm) headers['Content-Type'] = 'application/json';
    if (auth && accessToken) headers.Authorization = `Bearer ${accessToken}`;
    return fetch(`/api${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : isForm ? (body as FormData) : JSON.stringify(body),
      credentials: 'same-origin',
      signal,
    });
  };

  let res = await send();
  if (res.status === 401 && auth) {
    const session = await refreshSession();
    if (session) {
      res = await send();
    } else {
      emit(null);
    }
  }
  return parse(res) as Promise<T>;
}

/** Auth endpoints never trigger refresh-and-retry (a 401 there means wrong credentials). */
export const authApi = {
  checkEmail: (email: string) =>
    api<{ exists: boolean }>('/auth/check-email', { method: 'POST', body: { email }, auth: false }),
  register: (email: string, password: string) =>
    api<Session>('/auth/register', { method: 'POST', body: { email, password }, auth: false }),
  login: (email: string, password: string) =>
    api<Session>('/auth/login', { method: 'POST', body: { email, password }, auth: false }),
  sendOtp: (phone: string) =>
    api<{ sent: boolean; expiresInSec: number; resendInSec: number; demoCode?: string }>(
      '/auth/otp/send',
      {
        method: 'POST',
        body: { phone },
        auth: false,
      },
    ),
  verifyOtp: (phone: string, code: string) =>
    api<Session & { isNew: boolean }>('/auth/otp/verify', {
      method: 'POST',
      body: { phone, code },
      auth: false,
    }),
  forgotPassword: (email: string) =>
    api<{ sent: boolean; demoLink?: string }>('/auth/forgot-password', {
      method: 'POST',
      body: { email },
      auth: false,
    }),
  verifyResetToken: (token: string) =>
    api<{ valid: boolean }>('/auth/reset-password/verify', {
      method: 'POST',
      body: { token },
      auth: false,
    }),
  resetPassword: (token: string, password: string) =>
    api<Session>('/auth/reset-password', {
      method: 'POST',
      body: { token, password },
      auth: false,
    }),
  logout: () => api<{ ok: boolean }>('/auth/logout', { method: 'POST', auth: false }),
  logoutAll: () => api<{ ok: boolean }>('/auth/logout-all', { method: 'POST' }),
  changePassword: (currentPassword: string, newPassword: string) =>
    api<Session>('/auth/change-password', {
      method: 'POST',
      body: { currentPassword, newPassword },
    }),
  me: () => api<{ user: User }>('/me'),
};

/** Human message for any thrown error */
export function errorMessage(err: unknown, fallback = 'Something went wrong. Please try again.') {
  if (err instanceof ApiError) return err.message;
  if (err instanceof TypeError) return 'Network error. Check your connection and try again.';
  return fallback;
}
