import { api } from './api';
import type { CallMode } from './types';

export interface PublicCreator {
  name: string;
  username: string;
  bio: string;
  category: string;
  avatarUrl: string | null;
  theme: { accent: string };
  timezone: string;
}

export interface PublicCallType {
  id: string;
  title: string;
  description: string;
  durationMin: number;
  priceInr: number;
  mode: CallMode;
}

/** The creator's guest form and approval settings */
export interface BookingForm {
  requireCompany: boolean;
  requireNote: boolean;
  noteMinLength: number;
  autoAccept: boolean;
  cancelCutoffHours: number;
}

export const DEFAULT_BOOKING_FORM: BookingForm = {
  requireCompany: false,
  requireNote: true,
  noteMinLength: 20,
  autoAccept: false,
  cancelCutoffHours: 24,
};

export interface PublicProfile {
  creator: PublicCreator;
  bookingForm: BookingForm;
  callTypes: PublicCallType[];
}

export interface PublicDay {
  date: string;
  available: boolean;
  slots: number;
  /** Free times exist but the creator's daily limit is reached */
  fullyBooked: boolean;
}

export interface Slot {
  startAt: string;
  endAt: string;
}

export interface GuestDetails {
  name: string;
  email: string;
  company: string;
  note: string;
}

export interface CreatedBooking {
  id: string;
  title: string;
  startAt: string;
  endAt: string;
  durationMin: number;
  priceInr: number;
  status: string;
  guestEmail: string;
  creatorName: string;
}

export interface BookingStatusView {
  booking: {
    id: string;
    title: string;
    startAt: string;
    endAt: string;
    durationMin: number;
    priceInr: number;
    mode: CallMode;
    status: 'requested' | 'confirmed' | 'declined' | 'cancelled' | 'completed';
    displayStatus: string;
    guestName: string;
    meetingUrl: string | null;
    declineReason: string | null;
    declineNote: string;
    cancelReason: string;
    cancelledBy: 'creator' | 'guest' | null;
    timeline: { status: string; at: string }[];
    createdAt: string;
    cancelCutoffHours: number;
    cancelDeadline: string;
    canCancel: boolean;
  };
  creator: {
    name: string;
    username: string;
    avatarUrl: string | null;
    theme: { accent: string };
    timezone: string;
  };
}

const base = (u: string) => `/public/${encodeURIComponent(u)}`;

export const publicApi = {
  days: (username: string, callTypeId: string, tz: string, days = 14) =>
    api<{ timezone: string; days: PublicDay[] }>(
      `${base(username)}/days?callTypeId=${callTypeId}&days=${days}&tz=${encodeURIComponent(tz)}`,
      { auth: false },
    ),
  slots: (username: string, callTypeId: string, date: string, tz: string) =>
    api<Slot[]>(
      `${base(username)}/slots?callTypeId=${callTypeId}&date=${date}&tz=${encodeURIComponent(tz)}`,
      {
        auth: false,
      },
    ),
  book: (username: string, body: { callTypeId: string; startAt: string; guest: GuestDetails }) =>
    api<{ booking: CreatedBooking; statusUrl: string; statusToken: string }>(
      `${base(username)}/bookings`,
      {
        method: 'POST',
        body,
        auth: false,
      },
    ),
  status: (id: string, token: string) =>
    api<BookingStatusView>(
      `/public/bookings/${encodeURIComponent(id)}?token=${encodeURIComponent(token)}`,
      { auth: false },
    ),
  cancel: (id: string, token: string, reason: string) =>
    api<BookingStatusView>(
      `/public/bookings/${encodeURIComponent(id)}/cancel?token=${encodeURIComponent(token)}`,
      { method: 'POST', body: { reason }, auth: false },
    ),
};

/** Server-side fetch (React Server Components): talks to Express directly. */
export async function fetchPublicProfile(username: string): Promise<PublicProfile | null> {
  if (!/^[a-z0-9_]{3,20}$/i.test(username)) return null;
  const apiUrl = process.env.API_URL ?? 'http://localhost:4000';
  // Always fresh: call type ids must match what the booking API accepts right now
  const res = await fetch(`${apiUrl}/api/public/${encodeURIComponent(username.toLowerCase())}`, {
    cache: 'no-store',
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Failed to load creator (${res.status})`);
  return res.json();
}
