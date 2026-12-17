import { api } from './api';
import type {
  Availability,
  Booking,
  BookingPage,
  BookingSummary,
  BookingTab,
  CallType,
  DeclineReason,
} from './types';

export type CallTypeInput = Omit<CallType, 'id' | 'createdAt'>;

export const bookingsApi = {
  list: (tab: BookingTab, page = 1) => api<BookingPage>(`/bookings?tab=${tab}&page=${page}`),
  summary: () => api<BookingSummary>('/bookings/summary'),
  next: () => api<{ booking: Booking | null; serverTime: string }>('/bookings/next'),
  get: (id: string) => api<{ booking: Booking }>(`/bookings/${id}`),
  accept: (id: string) => api<{ booking: Booking }>(`/bookings/${id}/accept`, { method: 'POST' }),
  decline: (id: string, reason: DeclineReason, note: string) =>
    api<{ booking: Booking }>(`/bookings/${id}/decline`, {
      method: 'POST',
      body: { reason, note },
    }),
  undoDecline: (id: string) =>
    api<{ booking: Booking }>(`/bookings/${id}/undo-decline`, { method: 'POST' }),
  cancel: (id: string, reason: string) =>
    api<{ booking: Booking }>(`/bookings/${id}/cancel`, { method: 'POST', body: { reason } }),
  cancelAll: (reason: string, date?: string) =>
    api<{ cancelled: number }>('/bookings/cancel-all', {
      method: 'POST',
      body: date ? { reason, date } : { reason },
    }),
  complete: (id: string) =>
    api<{ booking: Booking }>(`/bookings/${id}/complete`, { method: 'POST' }),
};

export const callTypesApi = {
  list: () => api<{ callTypes: CallType[] }>('/call-types'),
  create: (body: CallTypeInput) =>
    api<{ callType: CallType }>('/call-types', { method: 'POST', body }),
  update: (id: string, body: Partial<CallTypeInput>) =>
    api<{ callType: CallType }>(`/call-types/${id}`, { method: 'PATCH', body }),
  remove: (id: string) => api<{ ok: boolean }>(`/call-types/${id}`, { method: 'DELETE' }),
};

export const availabilityApi = {
  get: () => api<{ availability: Availability }>('/availability'),
  save: (body: Availability) =>
    api<{ availability: Availability }>('/availability', { method: 'PUT', body }),
};

export const qk = {
  summary: ['summary'] as const,
  bookings: (tab: BookingTab) => ['bookings', tab] as const,
  allBookings: ['bookings'] as const,
  booking: (id: string) => ['booking', id] as const,
  callTypes: ['call-types'] as const,
  availability: ['availability'] as const,
  next: ['bookings-next'] as const,
};
