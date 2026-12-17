export const CATEGORIES = [
  'Content creator',
  'Coach',
  'Consultant',
  'Designer',
  'Developer',
  'Other',
] as const;

export const ACCENTS = [
  { name: 'Indigo', value: '#4f46e5' },
  { name: 'Black', value: '#0f172a' },
  { name: 'Emerald', value: '#059669' },
  { name: 'Rose', value: '#e11d48' },
  { name: 'Amber', value: '#d97706' },
] as const;

/** Brand host shown in the UI ("slotly.app/aanya") */
export const DISPLAY_HOST = 'slotly.app';

export const MAX_AVATAR_BYTES = 5 * 1024 * 1024;
export const AVATAR_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

/** Real, shareable URL of a creator's page on this deployment */
export function publicPageUrl(username: string) {
  const origin =
    typeof window !== 'undefined'
      ? window.location.origin
      : (process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000');
  return `${origin}/${username}`;
}
