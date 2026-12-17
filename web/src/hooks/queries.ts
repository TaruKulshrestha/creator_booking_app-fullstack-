'use client';

import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { availabilityApi, bookingsApi, callTypesApi, qk } from '@/lib/dashboard-api';
import type { BookingTab } from '@/lib/types';

export const useSummary = () => useQuery({ queryKey: qk.summary, queryFn: bookingsApi.summary });

export const useBookings = (tab: BookingTab) =>
  useInfiniteQuery({
    queryKey: qk.bookings(tab),
    queryFn: ({ pageParam }) => bookingsApi.list(tab, pageParam),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.hasMore ? last.page + 1 : undefined),
  });

export const useCallTypes = () =>
  useQuery({ queryKey: qk.callTypes, queryFn: async () => (await callTypesApi.list()).callTypes });

export const useAvailability = () =>
  useQuery({
    queryKey: qk.availability,
    queryFn: async () => (await availabilityApi.get()).availability,
    refetchOnWindowFocus: false,
  });
