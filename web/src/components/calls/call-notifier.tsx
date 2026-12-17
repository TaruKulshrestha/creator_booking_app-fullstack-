'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { BellRing, X } from 'lucide-react';
import { Button, buttonVariants } from '@/components/ui';
import { useUser } from '@/components/auth/auth-provider';
import { useNow } from '@/hooks/use-now';
import { bookingsApi, qk } from '@/lib/dashboard-api';
import { formatTimeRange } from '@/lib/format';
import {
  dismissAlert,
  onAlertsChange,
  playChime,
  readAlerts,
  snoozeAlert,
  type AlertState,
} from './alert-store';

const POPUP_WINDOW_MS = 10 * 60_000;
const SNOOZE_MS = 5 * 60_000;

const minutesLabel = (ms: number) => {
  const m = Math.max(1, Math.ceil(ms / 60_000));
  return `${m} min`;
};

/**
 * Global call reminders for the dashboard. Polls /bookings/next every 60 s (and on focus).
 * Shows a popup when a confirmed call starts within 10 minutes and a banner while one is in progress.
 */
export function CallNotifier() {
  const user = useUser();
  const pathname = usePathname();
  const router = useRouter();
  const now = useNow(5_000);
  const [alerts, setAlerts] = useState<AlertState>(readAlerts);
  const notified = useRef<Set<string>>(new Set());

  useEffect(() => onAlertsChange(() => setAlerts(readAlerts())), []);

  const { data } = useQuery({
    queryKey: qk.next,
    queryFn: bookingsApi.next,
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
  });
  const b = data?.booking ?? null;

  const start = b ? +new Date(b.startAt) : 0;
  const end = b ? +new Date(b.endAt) : 0;
  const first = b?.guest.name.split(' ')[0] ?? '';
  const inLobby = !!b && pathname === `/dashboard/lobby/${b.id}`;

  const showPopup =
    !!b &&
    b.status === 'confirmed' &&
    now < start &&
    start - now <= POPUP_WINDOW_MS &&
    !alerts.dismissed[b.id] &&
    !((alerts.snoozedUntil[b.id] ?? 0) > now) &&
    !inLobby;

  const showBanner =
    !!b &&
    b.status === 'confirmed' &&
    now >= start &&
    now < end &&
    !alerts.lobbyOpened[b.id] &&
    !inLobby;

  // Sound and desktop notification the first time a popup appears for a booking
  useEffect(() => {
    if (!showPopup || !b || notified.current.has(b.id)) return;
    notified.current.add(b.id);
    playChime();
    if (
      typeof Notification !== 'undefined' &&
      Notification.permission === 'granted' &&
      document.visibilityState !== 'visible'
    ) {
      const n = new Notification(`Your call with ${first} is coming up`, {
        body: `${formatTimeRange(b.startAt, b.endAt, user.timezone)} · ${b.title}`,
        tag: `slotly-${b.id}`,
      });
      n.onclick = () => {
        window.focus();
        router.push(`/dashboard/lobby/${b.id}`);
      };
    }
  }, [showPopup, b, first, user.timezone, router]);

  const [permission, setPermission] = useState<NotificationPermission | 'unsupported'>(() =>
    typeof Notification === 'undefined' ? 'unsupported' : Notification.permission,
  );

  return (
    <>
      {showBanner && b && (
        <div className="sticky top-14 z-20 bg-accent text-white lg:top-0" role="status">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6 lg:px-8">
            <p className="flex items-center gap-2 text-sm font-medium">
              <span className="relative flex h-2.5 w-2.5" aria-hidden>
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-white opacity-75" />
                <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-white" />
              </span>
              {first} is waiting · Started{' '}
              {now - start < 60_000 ? 'just now' : `${Math.floor((now - start) / 60_000)} min ago`}
            </p>
            <Link
              href={`/dashboard/lobby/${b.id}`}
              className={buttonVariants({
                size: 'sm',
                variant: 'secondary',
                className: 'border-white',
              })}
            >
              Join now
            </Link>
          </div>
        </div>
      )}

      {showPopup && b && (
        <div
          role="alertdialog"
          aria-labelledby="call-popup-title"
          aria-describedby="call-popup-desc"
          className="fixed inset-x-3 bottom-3 z-40 animate-slide-up rounded-2xl border border-slate-200 bg-white p-5 shadow-xl sm:inset-x-auto sm:bottom-5 sm:right-5 sm:w-[380px]"
        >
          <button
            type="button"
            onClick={() => dismissAlert(b.id)}
            aria-label="Dismiss reminder"
            className="absolute right-3 top-3 rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
          <p className="inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-2.5 py-1 text-xs font-semibold text-accent">
            <BellRing className="h-3.5 w-3.5" aria-hidden /> Starts in {minutesLabel(start - now)}
          </p>
          <h2 id="call-popup-title" className="mt-3 pr-6 text-base text-slate-900">
            Your call with {first} is coming up
          </h2>
          <p id="call-popup-desc" className="mt-1 text-sm text-slate-500">
            {formatTimeRange(b.startAt, b.endAt, user.timezone)} ·{' '}
            {b.mode === 'video' ? 'Video' : 'Voice'} · {b.title}
          </p>
          <div className="mt-4 flex gap-2">
            <Button
              variant="secondary"
              className="flex-1"
              onClick={() => snoozeAlert(b.id, SNOOZE_MS)}
            >
              Remind me in 5 min
            </Button>
            <Link
              href={`/dashboard/lobby/${b.id}`}
              className={buttonVariants({ className: 'flex-1' })}
            >
              Open lobby
            </Link>
          </div>
          {permission === 'default' && (
            <button
              type="button"
              onClick={async () => setPermission(await Notification.requestPermission())}
              className="mt-3 text-xs font-medium text-slate-500 underline hover:text-slate-800"
            >
              Get desktop alerts for future calls
            </button>
          )}
        </div>
      )}
    </>
  );
}
