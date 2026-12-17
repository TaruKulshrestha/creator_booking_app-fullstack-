'use client';

import { useMutation, useQueryClient, type InfiniteData } from '@tanstack/react-query';
import { toast } from '@/components/ui';
import { ApiError, errorMessage } from '@/lib/api';
import { bookingsApi, qk } from '@/lib/dashboard-api';
import type { Booking, BookingPage, BookingSummary, BookingTab, DeclineReason } from '@/lib/types';

type Pages = InfiniteData<BookingPage, number>;
const firstName = (name: string) => name.split(' ')[0] || name;

/** Booking mutations with optimistic cache updates and rollback. */
export function useBookingActions() {
  const qc = useQueryClient();

  const snapshot = () => ({
    requests: qc.getQueryData<Pages>(qk.bookings('requests')),
    upcoming: qc.getQueryData<Pages>(qk.bookings('upcoming')),
    summary: qc.getQueryData<BookingSummary>(qk.summary),
  });
  type Snap = ReturnType<typeof snapshot>;

  const restore = (s?: Snap) => {
    if (!s) return;
    qc.setQueryData(qk.bookings('requests'), s.requests);
    qc.setQueryData(qk.bookings('upcoming'), s.upcoming);
    qc.setQueryData(qk.summary, s.summary);
  };

  const removeFrom = (tab: BookingTab, id: string) =>
    qc.setQueryData<Pages>(qk.bookings(tab), (data) =>
      data
        ? {
            ...data,
            pages: data.pages.map((p) => ({ ...p, items: p.items.filter((b) => b.id !== id) })),
          }
        : data,
    );

  const insertInto = (tab: BookingTab, booking: Booking) =>
    qc.setQueryData<Pages>(qk.bookings(tab), (data) => {
      if (!data || data.pages.length === 0) return data;
      const items = [...data.pages[0].items.filter((b) => b.id !== booking.id), booking].sort(
        (a, b) => +new Date(a.startAt) - +new Date(b.startAt),
      );
      return { ...data, pages: [{ ...data.pages[0], items }, ...data.pages.slice(1)] };
    });

  const bumpSummary = (delta: Partial<Record<'pending' | 'upcoming' | 'upcomingWeek', number>>) =>
    qc.setQueryData<BookingSummary>(qk.summary, (s) =>
      s
        ? {
            ...s,
            pending: Math.max(0, s.pending + (delta.pending ?? 0)),
            upcoming: Math.max(0, s.upcoming + (delta.upcoming ?? 0)),
            upcomingWeek: Math.max(0, s.upcomingWeek + (delta.upcomingWeek ?? 0)),
          }
        : s,
    );

  const settle = () => {
    void qc.invalidateQueries({ queryKey: qk.allBookings });
    void qc.invalidateQueries({ queryKey: qk.summary });
    void qc.invalidateQueries({ queryKey: qk.next });
  };

  const accept = useMutation({
    mutationFn: (b: Booking) => bookingsApi.accept(b.id),
    onMutate: async (b) => {
      await qc.cancelQueries({ queryKey: qk.allBookings });
      const snap = snapshot();
      removeFrom('requests', b.id);
      insertInto('upcoming', { ...b, status: 'confirmed', displayStatus: 'confirmed' });
      bumpSummary({ pending: -1, upcoming: 1 });
      return snap;
    },
    onSuccess: (_res, b) => toast.success(`Call confirmed with ${firstName(b.guest.name)}`),
    onError: (err, _b, snap) => {
      restore(snap);
      toast.error(
        err instanceof ApiError && err.code === 'SLOT_CLASH'
          ? 'You already have a call at this time'
          : errorMessage(err),
      );
    },
    onSettled: settle,
  });

  const undoDecline = useMutation({
    mutationFn: (b: Booking) => bookingsApi.undoDecline(b.id),
    onSuccess: (_res, b) => toast.success(`Request from ${firstName(b.guest.name)} restored`),
    onError: (err) => toast.error(errorMessage(err)),
    onSettled: settle,
  });

  const decline = useMutation({
    mutationFn: ({
      booking,
      reason,
      note,
    }: {
      booking: Booking;
      reason: DeclineReason;
      note: string;
    }) => bookingsApi.decline(booking.id, reason, note),
    onMutate: async ({ booking }) => {
      await qc.cancelQueries({ queryKey: qk.allBookings });
      const snap = snapshot();
      removeFrom('requests', booking.id);
      bumpSummary({ pending: -1 });
      return snap;
    },
    onSuccess: (_res, { booking }) => {
      toast(`Request declined. ${firstName(booking.guest.name)} will be notified.`, {
        duration: 5000,
        action: { label: 'Undo', onClick: () => undoDecline.mutate(booking) },
      });
    },
    onError: (err, _v, snap) => {
      restore(snap);
      toast.error(errorMessage(err));
    },
    onSettled: settle,
  });

  const cancel = useMutation({
    mutationFn: ({ booking, reason }: { booking: Booking; reason: string }) =>
      bookingsApi.cancel(booking.id, reason),
    onMutate: async ({ booking }) => {
      await qc.cancelQueries({ queryKey: qk.allBookings });
      const snap = snapshot();
      removeFrom('upcoming', booking.id);
      bumpSummary({ upcoming: -1 });
      return snap;
    },
    onSuccess: (_r, { booking }) =>
      toast.success(`Call with ${firstName(booking.guest.name)} cancelled`),
    onError: (err, _v, snap) => {
      restore(snap);
      toast.error(errorMessage(err));
    },
    onSettled: settle,
  });

  const complete = useMutation({
    mutationFn: (b: Booking) => bookingsApi.complete(b.id),
    onSuccess: () => toast.success('Marked as completed'),
    onError: (err) => toast.error(errorMessage(err)),
    onSettled: settle,
  });

  return { accept, decline, undoDecline, cancel, complete };
}
