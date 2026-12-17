import crypto from 'node:crypto';
import { User } from '../models/User';

export const USERNAME_RE = /^[a-z0-9_]{3,20}$/;

/** Paths used by the web app (and a few obvious ones) can never be usernames. */
export const RESERVED_USERNAMES = new Set([
  'about',
  'admin',
  'api',
  'app',
  'auth',
  'blog',
  'book',
  'booking',
  'bookings',
  'contact',
  'dashboard',
  'demo_page',
  'faq',
  'features',
  'forgot_password',
  'help',
  'home',
  'index',
  'login',
  'logout',
  'me',
  'new',
  'null',
  'onboarding',
  'pricing',
  'privacy',
  'public',
  'register',
  'reset_password',
  'root',
  'settings',
  'signin',
  'signup',
  'slotly',
  'static',
  'styleguide',
  'support',
  'system',
  'terms',
  'undefined',
  'uploads',
  'user',
  'users',
  'www',
]);

export const isReserved = (name: string) => RESERVED_USERNAMES.has(name);

async function isFree(name: string, exceptUserId?: string) {
  if (!USERNAME_RE.test(name) || isReserved(name)) return false;
  const existing = await User.findOne({ username: name }).select('_id').lean();
  return !existing || existing._id.toString() === exceptUserId;
}

export async function isUsernameAvailable(name: string, exceptUserId?: string) {
  return isFree(name, exceptUserId);
}

/** Two available alternatives, e.g. "aanya_123" and "aanya_calls". */
export async function suggestUsernames(name: string, exceptUserId?: string): Promise<string[]> {
  const base =
    name
      .toLowerCase()
      .replace(/[^a-z0-9_]/g, '')
      .slice(0, 14) || 'creator';
  const out: string[] = [];
  const candidates = [
    `${base}_${crypto.randomInt(100, 1000)}`,
    `${base}_calls`,
    `${base}_${crypto.randomInt(100, 1000)}`,
    `${base}_live`,
    `${base}_hq`,
    `${base}${crypto.randomInt(1000, 10000)}`,
  ];
  for (const c of candidates) {
    if (out.length === 2) break;
    if (!out.includes(c) && (await isFree(c, exceptUserId))) out.push(c);
  }
  return out;
}
