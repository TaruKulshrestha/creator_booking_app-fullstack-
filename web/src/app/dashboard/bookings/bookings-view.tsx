'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { CalendarCheck, Inbox, History, Settings2, Share2 } from 'lucide-react';
import { Button, EmptyState, Skeleton, Tabs, buttonVariants, toast } from '@/components/ui';
import { useUser } from '@/components/auth/auth-provider';
import { PageHeader } from '@/components/dashboard/page-header';
import { BookingRow } from '@/components/bookings/booking-row';
import { BookingDrawer } from '@/components/bookings/booking-drawer';
import { CancelModal, DeclineModal } from '@/components/bookings/modals';
import { SetupHero } from '@/components/bookings/setup-hero';
import { useBookingActions } from '@/components/bookings/use-booking-actions';
import { copyText } from '@/components/profile/copy-button';
import { useBookings, useCallTypes, useSummary } from '@/hooks/queries';
import { useNow } from '@/hooks/use-now';
import { publicPageUrl } from '@/lib/constants';
import { dateKey, relativeDayLabel } from '@/lib/format';
import type { Booking, BookingTab } from '@/lib/types';

const TABS: BookingTab[] = ['requests', 'upcoming', 'past'];

const EMPTY: Record<BookingTab, { icon: typeof Inbox; title: string; text: string }> = {
  requests: {
    icon: Inbox,
    title: 'No pending requests',
    text: 'New booking requests from your page will appear here.',
  },
  upcoming: {
    icon: CalendarCheck,
    title: 'No upcoming calls',
    text: 'Requests you accept show up here, grouped by day.',
  },
  past: {
    icon: History,
    title: 'No past calls yet',
    text: 'Completed, declined and cancelled calls will be listed here.',
  },
};

function ListSkeleton() {
  return (
    <ul className="divide-y divide-slate-100" aria-busy="true" aria-label="Loading bookings">
      {Array.from({ length: 3 }, (_, i) => (
        <li key={i} className="flex items-center gap-4 p-5">
          <Skeleton className="h-14 w-14 rounded-xl" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-3.5 w-64" />
          </div>
          <Skeleton className="h-8 w-40" />
        </li>
      ))}
    </ul>
  );
}

export function BookingsView() {
  const user = useUser();
  const tz = user.timezone;
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const raw = params.get('tab') as BookingTab | null;
  const tab: BookingTab = raw && TABS.includes(raw) ? raw : 'requests';

  const summary = useSummary();
  const callTypes = useCallTypes();
  const list = useBookings(tab);
  const actions = useBookingActions();
  const now = useNow(30_000);

  const [viewing, setViewing] = useState<Booking | null>(null);
  const [declining, setDeclining] = useState<Booking | null>(null);
  const [cancelling, setCancelling] = useState<Booking | null>(null);

  const setTab = (t: BookingTab) => router.replace(`${pathname}?tab=${t}`, { scroll: false });
  const items = useMemo(() => list.data?.pages.flatMap((p) => p.items) ?? [], [list.data]);

  const share = async () => {
    if (await copyText(publicPageUrl(user.username ?? ''))) toast.success('Link copied');
  };

  const row = (b: Booking, variant: 'request' | 'upcoming' | 'past') => (
    <BookingRow
      key={b.id}
      booking={b}
      tz={tz}
      variant={variant}
      now={now}
      onView={() => setViewing(b)}
      onAccept={() => actions.accept.mutate(b)}
      onDecline={() => setDeclining(b)}
      onCancel={() => setCancelling(b)}
      onComplete={() => actions.complete.mutate(b)}
      busy={actions.accept.isPending && actions.accept.variables?.id === b.id}
    />
  );

  // Upcoming calls grouped by day: "Today", "Tomorrow", "Fri, 19 Dec"
  const groups = useMemo(() => {
    if (tab !== 'upcoming') return [];
    const map = new Map<string, Booking[]>();
    for (const b of items) {
      const k = dateKey(b.startAt, tz);
      map.set(k, [...(map.get(k) ?? []), b]);
    }
    return [...map.values()];
  }, [items, tab, tz]);

  const empty = EMPTY[tab];

  return (
    <>
      <PageHeader
        title="Bookings"
        subtitle="Requests, upcoming calls and your call history"
        actions={
          <>
            <Link
              href="/dashboard/bookings/settings"
              className={buttonVariants({ variant: 'secondary' })}
            >
              <Settings2 className="h-4 w-4" aria-hidden /> Availability &amp; pricing
            </Link>
            <Button onClick={share}>
              <Share2 className="h-4 w-4" aria-hidden /> Share booking link
            </Button>
          </>
        }
      />

      {callTypes.data && callTypes.data.length === 0 && (
        <div className="mb-6">
          <SetupHero />
        </div>
      )}

      <div className="rounded-xl border border-slate-200 bg-white">
        <Tabs
          ariaLabel="Booking lists"
          className="px-3 sm:px-5"
          value={tab}
          onChange={setTab}
          items={[
            { value: 'requests', label: 'Requests', count: summary.data?.pending },
            { value: 'upcoming', label: 'Upcoming', count: summary.data?.upcoming },
            { value: 'past', label: 'Past' },
          ]}
        />
        <div role="tabpanel" aria-label={tab}>
          {list.isLoading ? (
            <ListSkeleton />
          ) : list.isError ? (
            <div className="p-6">
              <EmptyState
                title="Couldn't load bookings"
                description="Check your connection and try again."
                action={
                  <Button variant="secondary" onClick={() => list.refetch()}>
                    Try again
                  </Button>
                }
              />
            </div>
          ) : items.length === 0 ? (
            <div className="p-4 sm:p-6">
              <EmptyState icon={empty.icon} title={empty.title} description={empty.text} />
            </div>
          ) : tab === 'upcoming' ? (
            <div>
              {groups.map((group) => (
                <section
                  key={dateKey(group[0].startAt, tz)}
                  aria-label={relativeDayLabel(group[0].startAt, tz)}
                >
                  <h3 className="border-b border-slate-100 bg-slate-50/70 px-5 py-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {relativeDayLabel(group[0].startAt, tz)}
                  </h3>
                  <ul className="divide-y divide-slate-100">
                    {group.map((b) => row(b, 'upcoming'))}
                  </ul>
                </section>
              ))}
            </div>
          ) : (
            <>
              <ul className="divide-y divide-slate-100">
                {items.map((b) => row(b, tab === 'requests' ? 'request' : 'past'))}
              </ul>
              {tab === 'past' && list.hasNextPage && (
                <div className="border-t border-slate-100 p-4 text-center">
                  <Button
                    variant="secondary"
                    onClick={() => list.fetchNextPage()}
                    loading={list.isFetchingNextPage}
                  >
                    Load more
                  </Button>
                </div>
              )}
            </>
          )}
        </div>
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
      <CancelModal
        booking={cancelling}
        onClose={() => setCancelling(null)}
        onConfirm={(reason) => {
          if (cancelling) actions.cancel.mutate({ booking: cancelling, reason });
          setCancelling(null);
        }}
      />
    </>
  );
}
