'use client';

import { useState } from 'react';
import Link from 'next/link';
import { CalendarCheck, CalendarClock, Inbox, IndianRupee, PhoneCall } from 'lucide-react';
import { Avatar, Button, EmptyState, Skeleton, buttonVariants } from '@/components/ui';
import { useUser } from '@/components/auth/auth-provider';
import { BookingDrawer } from '@/components/bookings/booking-drawer';
import { DeclineModal } from '@/components/bookings/modals';
import { SetupHero } from '@/components/bookings/setup-hero';
import { canJoin } from '@/components/bookings/booking-row';
import { DateBadge, ModeIcon } from '@/components/bookings/parts';
import { useBookingActions } from '@/components/bookings/use-booking-actions';
import { useBookings, useCallTypes, useSummary } from '@/hooks/queries';
import { useNow } from '@/hooks/use-now';
import {
  durationLabel,
  formatInr,
  formatTimeRange,
  greeting,
  relativeDayLabel,
} from '@/lib/format';
import type { Booking } from '@/lib/types';

function Stat({
  icon: Icon,
  label,
  value,
  hint,
  loading,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: React.ReactNode;
  hint?: string;
  loading?: boolean;
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-slate-500">{label}</p>
        <Icon className="h-4 w-4 text-slate-500" aria-hidden />
      </div>
      {loading ? (
        <Skeleton className="mt-3 h-8 w-20" />
      ) : (
        <p className="mt-2 text-3xl font-semibold tabular-nums text-slate-900">{value}</p>
      )}
      {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </div>
  );
}

function Panel({
  title,
  href,
  children,
}: {
  title: string;
  href: string;
  children: React.ReactNode;
}) {
  return (
    <section className="min-w-0 rounded-xl border border-slate-200 bg-white">
      <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
        <h2 className="text-base text-slate-900">{title}</h2>
        <Link href={href} className="text-sm font-medium text-accent hover:underline">
          View all
        </Link>
      </div>
      {children}
    </section>
  );
}

function MiniSkeleton() {
  return (
    <div className="space-y-4 p-5" aria-busy="true">
      {[0, 1].map((i) => (
        <div key={i} className="flex items-center gap-3">
          <Skeleton className="h-12 w-12 rounded-xl" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-3 w-48" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function HomeView() {
  const user = useUser();
  const tz = user.timezone;
  const summary = useSummary();
  const callTypes = useCallTypes();
  const upcoming = useBookings('upcoming');
  const requests = useBookings('requests');
  const actions = useBookingActions();
  const now = useNow(30_000);
  const [viewing, setViewing] = useState<Booking | null>(null);
  const [declining, setDeclining] = useState<Booking | null>(null);

  const nextCalls = (upcoming.data?.pages[0]?.items ?? []).slice(0, 3);
  const latestRequests = (requests.data?.pages[0]?.items ?? [])
    .filter((b) => b.displayStatus === 'requested')
    .sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt))
    .slice(0, 3);
  const s = summary.data;

  return (
    <>
      <div className="mb-6">
        <h1 className="text-2xl text-slate-900">
          {greeting(tz)}, {user.name.split(' ')[0]}
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Here&apos;s what&apos;s happening with your page today
        </p>
      </div>

      {callTypes.data && callTypes.data.length === 0 && (
        <div className="mb-6">
          <SetupHero />
        </div>
      )}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat
          icon={Inbox}
          label="Pending requests"
          value={s?.pending ?? 0}
          loading={summary.isLoading}
        />
        <Stat
          icon={CalendarClock}
          label="Upcoming calls"
          value={s?.upcomingWeek ?? 0}
          hint="Next 7 days"
          loading={summary.isLoading}
        />
        <Stat
          icon={IndianRupee}
          label="Earnings this month"
          value={formatInr(s?.earningsThisMonth ?? 0)}
          hint="Confirmed and completed"
          loading={summary.isLoading}
        />
        <Stat
          icon={PhoneCall}
          label="Total calls"
          value={s?.totalCalls ?? 0}
          loading={summary.isLoading}
        />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Panel title="Upcoming calls" href="/dashboard/bookings?tab=upcoming">
          {upcoming.isLoading ? (
            <MiniSkeleton />
          ) : nextCalls.length === 0 ? (
            <div className="p-5">
              <EmptyState
                icon={CalendarCheck}
                title="No upcoming calls"
                description="Accepted requests will show up here."
              />
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {nextCalls.map((b) => (
                <li key={b.id} className="flex items-center gap-3 p-4">
                  <DateBadge date={b.startAt} tz={tz} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium text-slate-900">{b.guest.name}</p>
                    <p className="mt-0.5 flex items-center gap-1.5 truncate text-sm text-slate-500">
                      {relativeDayLabel(b.startAt, tz)} · {formatTimeRange(b.startAt, b.endAt, tz)}{' '}
                      · <ModeIcon mode={b.mode} />
                    </p>
                  </div>
                  {canJoin(b, now) ? (
                    <Link
                      href={`/dashboard/lobby/${b.id}`}
                      className={buttonVariants({ size: 'sm', variant: 'accent' })}
                    >
                      Join
                    </Link>
                  ) : (
                    <Button size="sm" variant="secondary" onClick={() => setViewing(b)}>
                      View
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Pending requests" href="/dashboard/bookings?tab=requests">
          {requests.isLoading ? (
            <MiniSkeleton />
          ) : latestRequests.length === 0 ? (
            <div className="p-5">
              <EmptyState
                icon={Inbox}
                title="No pending requests"
                description="Share your link to start getting booked."
              />
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {latestRequests.map((b) => (
                <li key={b.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
                  <button
                    type="button"
                    onClick={() => setViewing(b)}
                    className="flex min-w-0 flex-1 items-center gap-3 rounded-lg text-left"
                  >
                    <Avatar name={b.guest.name} />
                    <div className="min-w-0">
                      <p className="truncate font-medium text-slate-900">
                        {b.guest.name}
                        {b.guest.company && (
                          <span className="font-normal text-slate-500"> · {b.guest.company}</span>
                        )}
                      </p>
                      <p className="mt-0.5 truncate text-sm text-slate-500">
                        {relativeDayLabel(b.startAt, tz)} ·{' '}
                        {formatTimeRange(b.startAt, b.endAt, tz)} · {durationLabel(b.durationMin)} ·{' '}
                        {formatInr(b.priceInr, { free: true })}
                      </p>
                    </div>
                  </button>
                  <div className="flex gap-2">
                    <Button size="sm" variant="secondary" onClick={() => setDeclining(b)}>
                      Decline
                    </Button>
                    <Button size="sm" onClick={() => actions.accept.mutate(b)}>
                      Accept
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <BookingDrawer booking={viewing} tz={tz} onClose={() => setViewing(null)} />
      <DeclineModal
        booking={declining}
        onClose={() => setDeclining(null)}
        onConfirm={(reason, note) => {
          if (declining) actions.decline.mutate({ booking: declining, reason, note });
          setDeclining(null);
        }}
      />
    </>
  );
}
