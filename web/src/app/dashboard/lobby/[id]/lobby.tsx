'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, ChevronLeft, ExternalLink, MessageSquareQuote } from 'lucide-react';
import { Avatar, Button, EmptyState, Skeleton, buttonVariants, toast } from '@/components/ui';
import { useUser } from '@/components/auth/auth-provider';
import { DeviceCheck } from '@/components/calls/device-check';
import { markLobbyOpened } from '@/components/calls/alert-store';
import { ModeIcon, StatusBadge } from '@/components/bookings/parts';
import { useNow } from '@/hooks/use-now';
import { ApiError, errorMessage } from '@/lib/api';
import { bookingsApi, qk } from '@/lib/dashboard-api';
import { durationLabel, formatInr, formatSlot } from '@/lib/format';
import { cn } from '@/lib/cn';

const JOIN_EARLY_MS = 10 * 60_000;
const pad = (n: number) => String(n).padStart(2, '0');

function countdown(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h >= 24) return `${Math.floor(h / 24)}d ${h % 24}h`;
  return h > 0 ? `${h}:${pad(m)}:${pad(s % 60)}` : `${pad(m)}:${pad(s % 60)}`;
}

export function Lobby({ id }: { id: string }) {
  const user = useUser();
  const tz = user.timezone;
  const qc = useQueryClient();
  const now = useNow(1000);

  const { data, isLoading, error } = useQuery({
    queryKey: qk.booking(id),
    queryFn: async () => (await bookingsApi.get(id)).booking,
    retry: false,
  });

  useEffect(() => markLobbyOpened(id), [id]);

  const complete = useMutation({
    mutationFn: () => bookingsApi.complete(id),
    onSuccess: ({ booking }) => {
      qc.setQueryData(qk.booking(id), booking);
      void qc.invalidateQueries({ queryKey: ['bookings'] });
      void qc.invalidateQueries({ queryKey: qk.summary });
      toast.success('Marked as completed');
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const back = (
    <Link
      href="/dashboard/bookings?tab=upcoming"
      className="mb-4 inline-flex items-center gap-1 text-sm font-medium text-slate-500 hover:text-slate-900"
    >
      <ChevronLeft className="h-4 w-4" aria-hidden /> Bookings
    </Link>
  );

  if (isLoading) {
    return (
      <div className="mx-auto max-w-3xl">
        {back}
        <Skeleton className="h-96 w-full rounded-2xl" />
      </div>
    );
  }
  if (error || !data) {
    const msg =
      error instanceof ApiError && (error.status === 404 || error.status === 403)
        ? "This call doesn't exist or isn't yours."
        : errorMessage(error);
    return (
      <div className="mx-auto max-w-3xl">
        {back}
        <EmptyState
          title="Call not found"
          description={msg}
          action={
            <Link href="/dashboard/bookings" className={buttonVariants({ variant: 'secondary' })}>
              Go to Bookings
            </Link>
          }
        />
      </div>
    );
  }

  const b = data;
  const start = +new Date(b.startAt);
  const end = +new Date(b.endAt);
  const confirmed = b.status === 'confirmed';
  const before = now < start;
  const during = now >= start && now < end;
  const after = now >= end;
  const canJoin = confirmed && now >= start - JOIN_EARLY_MS && now < end && !!b.meetingUrl;
  const first = b.guest.name.split(' ')[0];

  return (
    <div className="mx-auto max-w-3xl">
      {back}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div
          className={cn(
            'px-6 py-8 text-center text-white sm:px-10',
            during && confirmed ? 'bg-accent' : 'bg-slate-900',
          )}
        >
          <p className="text-sm font-medium text-white/70">{b.title}</p>
          {confirmed ? (
            <p className="mt-2 text-4xl font-semibold tabular-nums sm:text-5xl" aria-live="off">
              {before ? (
                <>
                  <span className="sr-only">Starts in </span>
                  {countdown(start - now)}
                </>
              ) : during ? (
                now - start < 60_000 ? (
                  'Started just now'
                ) : (
                  `Started ${Math.floor((now - start) / 60_000)} min ago`
                )
              ) : (
                'Call ended'
              )}
            </p>
          ) : (
            <div className="mt-3 flex justify-center">
              <StatusBadge status={b.displayStatus} />
            </div>
          )}
          {confirmed && before && (
            <p className="mt-1 text-sm text-white/70">until your call starts</p>
          )}
          <p className="mt-4 text-sm text-white/80">{formatSlot(b.startAt, b.endAt, tz)}</p>
        </div>

        <div className="grid grid-cols-1 gap-6 p-6 sm:p-8 md:grid-cols-2">
          <div className="space-y-5">
            <div className="flex items-center gap-3">
              <Avatar name={b.guest.name} size="lg" />
              <div className="min-w-0">
                <p className="truncate text-lg font-semibold text-slate-900">{b.guest.name}</p>
                {b.guest.company && (
                  <p className="truncate text-sm text-slate-500">{b.guest.company}</p>
                )}
              </div>
            </div>
            <p className="flex flex-wrap items-center gap-1.5 text-sm text-slate-600">
              <ModeIcon mode={b.mode} /> {b.mode === 'video' ? 'Video' : 'Voice'} call ·{' '}
              {durationLabel(b.durationMin)} · {formatInr(b.priceInr, { free: true })}
            </p>
            <div>
              <p className="flex items-center gap-2 text-sm font-medium text-slate-900">
                <MessageSquareQuote className="h-4 w-4 text-slate-500" aria-hidden /> {first}&apos;s
                note
              </p>
              <p className="mt-2 whitespace-pre-wrap rounded-xl bg-slate-50 p-4 text-sm leading-relaxed text-slate-700">
                {b.guest.note || 'No note.'}
              </p>
            </div>
          </div>

          <div className="space-y-4">
            <DeviceCheck audioOnly={b.mode === 'voice'} />

            {confirmed && !after && (
              <div>
                {canJoin ? (
                  <a
                    href={b.meetingUrl!}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={buttonVariants({
                      variant: 'accent',
                      size: 'lg',
                      className: 'w-full',
                    })}
                  >
                    Join call <ExternalLink className="h-4 w-4" aria-hidden />
                  </a>
                ) : (
                  <Button size="lg" className="w-full" disabled>
                    Join call
                  </Button>
                )}
                <p className="mt-2 text-center text-xs text-slate-500">
                  {canJoin
                    ? 'Opens a private Jitsi Meet room in a new tab'
                    : 'You can join from 10 minutes before the start'}
                </p>
              </div>
            )}

            {confirmed && after && (
              <Button
                size="lg"
                className="w-full"
                onClick={() => complete.mutate()}
                loading={complete.isPending}
              >
                <CheckCircle2 className="h-4 w-4" aria-hidden /> Mark as completed
              </Button>
            )}
            {b.status === 'completed' && (
              <p className="flex items-center justify-center gap-2 rounded-xl bg-emerald-50 p-3 text-sm font-medium text-emerald-700">
                <CheckCircle2 className="h-4 w-4" aria-hidden /> This call is completed
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
