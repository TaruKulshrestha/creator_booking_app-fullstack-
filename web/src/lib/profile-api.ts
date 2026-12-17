import { ApiError, api, getAccessToken, refreshSession } from './api';
import type { User } from './types';

export interface ProfileInput {
  name?: string;
  username?: string;
  bio?: string;
  category?: string;
  theme?: { accent: string };
  timezone?: string;
}

export const profileApi = {
  update: (body: ProfileInput) => api<{ user: User }>('/me/profile', { method: 'PATCH', body }),
  completeOnboarding: () => api<{ user: User }>('/me/complete-onboarding', { method: 'POST' }),
  checkUsername: (name: string, signal?: AbortSignal) =>
    api<{ available: boolean; reason?: 'taken' | 'reserved' | 'invalid'; suggestions: string[] }>(
      `/usernames/${encodeURIComponent(name)}/available`,
      { auth: false, signal },
    ),
};

function xhrUpload(path: string, form: FormData, onProgress?: (pct: number) => void) {
  return new Promise<{ status: number; body: string }>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `/api${path}`);
    const token = getAccessToken();
    if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress?.(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onload = () => resolve({ status: xhr.status, body: xhr.responseText });
    xhr.onerror = () => reject(new TypeError('Network error'));
    xhr.send(form);
  });
}

/** Upload with progress (fetch can't report upload progress). Refreshes the session once on 401. */
export async function uploadAvatar(blob: Blob, onProgress?: (pct: number) => void) {
  const form = new FormData();
  form.append('avatar', blob, 'avatar.jpg');
  let res = await xhrUpload('/me/avatar', form, onProgress);
  if (res.status === 401 && (await refreshSession()))
    res = await xhrUpload('/me/avatar', form, onProgress);

  let data: { avatarUrl?: string; user?: User; error?: { code: string; message: string } } = {};
  try {
    data = JSON.parse(res.body);
  } catch {
    /* non-JSON error page */
  }
  if (res.status < 200 || res.status >= 300) {
    throw new ApiError(
      res.status,
      data.error?.code ?? 'UPLOAD_FAILED',
      data.error?.message ?? 'Upload failed',
    );
  }
  return data as { avatarUrl: string; user: User };
}
