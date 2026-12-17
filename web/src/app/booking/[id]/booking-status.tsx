'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CalendarClock,
  CheckCircle2,
  Clock,
  ExternalLink,
  Hourglass,
  Link2Off,
  XCircle,
} from 'lucide-react';
import {
  Avatar,
  Button,
  FieldError,
  Label,
  Modal,
  Skeleton,
  Textarea,
  buttonVariants,
  toast,
} from '@/components/ui';
import { LogoMark } from '@/components/ui/logo';
import { ModeIcon } from '@/components/bookings/parts';
import { useNow } from '@/hooks/use-now';
import { ApiError, errorMessage } from '@/lib/api';
import { publicApi, type BookingStatusView } from '@/lib/public-api';
import { durationLabel, formatDay, formatInr, formatSlot, formatTime, tzLabel } from '@/lib/format';
import { cn } from '@/lib/cn';

const JOIN_EARLY_MS = 10 * 60_000;

function visitorTz() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata';
  } catch {
    return 'Asia/Kolkata';
  }
}

const accentVars = (accent: string) =>
  ({
    '--color-accent': accent,
    '--color-accent-hover': `color-mix(in srgb, ${accent} 85%, black)`,
    '--color-accent-soft': `color-mix(in srgb, ${accent} 10%, white)`,
  }) as React.CSSProperties;

function Shell({ accent, children }: { accent?: string; children: React.ReactNode }) {
  return (
    <div className="min-h-dvh bg-slate-50" style={accent ? accentVars(accent) : undefined}>
      <div className="h-2 bg-accent" />
      <main className="mx-auto max-w-2xl px-4 py-8 sm:py-12">{children}</main>
      <footer className="pb-10 text-center">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-slate-700"
        >
          <LogoMark className="h-4 w-4" /> Powered by Slotly
        </Link>
      </footer>
    </div>
  );
}

type View = BookingStatusView['booking'];

function headline(b: View, first: string, now: number) {
  const ended = +new Date(b.endAt) <= now;
  switch (b.displayStatus) {
    case 'requested':
      return {
        icon: Hourglass,
        tone: 'amber',
        title: `Waiting for ${first} to confirm`,
        text: "You'll get an email as soon as they reply.",
      };
    case 'expired':
      return {
        icon: Clock,
        tone: 'slate',
        title: 'This request expired',
        text: `${first} didn't confirm before the start time.`,
      };
    case 'confirmed':
      return {
        icon: CheckCircle2,
        tone: 'emerald',
        title: 'Your call is confirmed',
        text: 'Join from this page when it starts. The link opens Jitsi Meet in your browser.',
      };
    case 'ended':
    case 'completed':
      return {
        icon: CheckCircle2,
        tone: 'slate',
        title: ended ? 'This call has ended' : 'Call completed',
        text: 'Thanks for booking.',
      };
    case 'declined':
      return {
        icon: XCircle,
        tone: 'red',
        title: `${first} declined this request`,
        text: 'You can pick another time that suits you both.',
      };
    default:
      return {
        icon: XCircle,
        tone: 'red',
        title: 'This booking was cancelled',
        text:
          b.cancelledBy === 'guest'
            ? 'You cancelled this booking.'
            : `${first} cancelled this call.`,
      };
  }
}

const TONES: Record<string, string> = {
  amber: 'bg-amber-50 text-amber-700',
  emerald: 'bg-emerald-50 text-emerald-700',
  red: 'bg-red-50 text-red-700',
  slate: 'bg-slate-100 text-slate-600',
};

const STEP_LABEL: Record<string, string> = {
  requested: 'Requested',
  confirmed: 'Confirmed',
  declined: 'Declined',
  cancelled: 'Cancelled',
  completed: 'Completed',
};

function Timeline({ b, first, tz }: { b: View; first: string; tz: string }) {
  // Collapse repeats (e.g. a decline that was undone) to the latest entry per status, in order
  const steps = b.timeline.filter(
    (s, i, all) => all.findIndex((x, j) => j > i && x.status === s.status) === -1,
  );
  const waiting = b.status === 'requested';
  return (
    <ol className="relative space-y-5" aria-label="Booking timeline">
      {steps.map((s, i) => {
        const bad = s.status === 'declined' || s.status === 'cancelled';
        return (
          <li key={`${s.status}-${i}`} className="relative flex gap-3">
            {(i < steps.length - 1 || waiting) && (
              <span
                className="absolute left-[11px] top-6 h-[calc(100%+0.25rem)] w-px bg-slate-200"
                aria-hidden
              />
            )}
            <span
              className={cn(
                'relative z-10 mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full',
                bad ? 'bg-red-100 text-red-600' : 'bg-emerald-100 text-emerald-700',
              )}
              aria-hidden
            >
              {bad ? <XCircle className="h-3.5 w-3.5" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
            </span>
            <div>
              <p className="text-sm font-medium text-slate-900">
                {STEP_LABEL[s.status] ?? s.status}
              </p>
              <p className="text-xs text-slate-500">
                {formatDay(s.at, tz)} · {formatTime(s.at, tz)}
              </p>
            </div>
          </li>
        );
      })}
      {waiting && (
        <li className="relative flex gap-3">
          <span
            className="relative z-10 mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 border-dashed border-slate-300 bg-white"
            aria-hidden
          />
          <div>
            <p className="text-sm font-medium text-slate-500">Confirmation</p>
            <p className="text-xs text-slate-500">Waiting for {first}</p>
          </div>
        </li>
      )}
    </ol>
  );
}

function CancelBookingModal({
  open,
  busy,
  onClose,
  onConfirm,
}: {
  open: boolean;
  busy: boolean;
  onClose: () => void;
  onConfirm: (reason: string) => void;
}) {
  const [reason, setReason] = useState('');
  return (
    <Modal
      open={open}
      onClose={() => !busy && onClose()}
      size="sm"
      title="Cancel this booking?"
      description="The creator will be told by email. This can't be undone."
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Keep booking
          </Button>
          <Button variant="danger" loading={busy} onClick={() => onConfirm(reason.trim())}>
            Cancel booking
          </Button>
        </>
      }
    >
      <Label htmlFor="guest-cancel-reason" optional>
        Reason
      </Label>
      <Textarea
        id="guest-cancel-reason"
        rows={3}
        maxLength={500}
        value={reason}
        data-autofocus
        onChange={(e) => setReason(e.target.value)}
        placeholder="Something came up, sorry for the short notice."
      />
    </Modal>
  );
}

export function BookingStatus({ id, token }: { id: string; token: string }) {
  const qc = useQueryClient();
  const now = useNow(15_000);
  const [tz] = useState(visitorTz);
  const [cancelOpen, setCancelOpen] = useState(false);
  const key = ['booking-status', id, token];

  const q = useQuery({
    queryKey: key,
    queryFn: () => publicApi.status(id, token),
    enabled: !!token,
    retry: (count, err) => !(err instanceof ApiError && err.status < 500) && count < 2,
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
  });

  const cancel = useMutation({
    mutationFn: (reason: string) => publicApi.cancel(id, token, reason),
    onSuccess: (data) => {
      qc.setQueryData(key, data);
      setCancelOpen(false);
      toast.success('Booking cancelled');
    },
    onError: (err) => {
      setCancelOpen(false);
      toast.error(errorMessage(err));
      void q.refetch();
    },
  });

  if (!token || (q.isError && q.error instanceof ApiError && q.error.status === 404)) {
    return (
      <Shell>
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
          <Link2Off className="mx-auto h-10 w-10 text-slate-400" aria-hidden />
          <h1 className="mt-4 text-xl text-slate-900">This link isn&apos;t valid</h1>
          <p className="mt-2 text-slate-600">
            Check that you opened the full link from your booking email.
          </p>
        </div>
      </Shell>
    );
  }

  if (q.isLoading || !q.data) {
    return (
      <Shell>
        {q.isError ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
            <p className="text-slate-700">Couldn&apos;t load your booking.</p>
            <FieldError className="justify-center">{errorMessage(q.error)}</FieldError>
            <Button variant="secondary" className="mt-4" onClick={() => q.refetch()}>
              Try again
            </Button>
          </div>
        ) : (
          <div className="space-y-4" aria-busy="true" aria-label="Loading your booking">
            <Skeleton className="h-16 w-64" />
            <Skeleton className="h-64 w-full rounded-2xl" />
          </div>
        )}
      </Shell>
    );
  }

  const { booking: b, creator } = q.data;
  const first = creator.name.split(' ')[0] || 'The creator';
  const start = +new Date(b.startAt);
  const end = +new Date(b.endAt);
  const h = headline(b, first, now);
  const Icon = h.icon;
  const open = b.status === 'requested' || b.status === 'confirmed';
  const upcoming = start > now;
  const canJoin =
    b.status === 'confirmed' && !!b.meetingUrl && now >= start - JOIN_EARLY_MS && now < end;
  const showJoin = b.status === 'confirmed' && now < end;
  const rebook = ['declined', 'cancelled', 'expired'].includes(b.displayStatus);

  return (
    <Shell accent={creator.theme.accent}>
      <div className="mb-6 flex items-center gap-3">
        <Avatar src={creator.avatarUrl} name={creator.name} size="lg" />
        <div className="min-w-0">
          <p className="text-sm text-slate-500">Your booking with</p>
          <h1 className="truncate text-xl text-slate-900">{creator.name}</h1>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="flex items-start gap-4 border-b border-slate-100 p-5 sm:p-6" role="status">
          <span
            className={cn(
              'flex h-11 w-11 shrink-0 items-center justify-center rounded-full',
              TONES[h.tone],
            )}
            aria-hidden
          >
            <Icon className="h-6 w-6" />
          </span>
          <div>
            <h2 className="text-lg text-slate-900">{h.title}</h2>
            <p className="mt-0.5 text-sm text-slate-600">{h.text}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 p-5 sm:grid-cols-[minmax(0,1fr)_200px] sm:p-6">
          <div className="space-y-5">
            <dl className="space-y-3 text-sm">
              <div>
                <dt className="sr-only">Call</dt>
                <dd className="flex items-start gap-2.5">
                  <ModeIcon mode={b.mode} className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
                  <span>
                    <span className="font-medium text-slate-900">{b.title}</span>
                    <span className="text-slate-500">
                      {' '}
                      · {b.mode === 'video' ? 'Video' : 'Voice'} call ·{' '}
                      {durationLabel(b.durationMin)} · {formatInr(b.priceInr, { free: true })}
                    </span>
                  </span>
                </dd>
              </div>
              <div>
                <dt className="sr-only">When</dt>
                <dd className="flex items-start gap-2.5 text-slate-900">
                  <CalendarClock className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" aria-hidden />
                  <span>
                    {formatSlot(b.startAt, b.endAt, tz)}{' '}
                    <span className="text-slate-500">({tzLabel(tz)})</span>
                  </span>
                </dd>
              </div>
            </dl>

            {b.status === 'declined' && (b.declineReason || b.declineNote) && (
              <div className="rounded-xl bg-slate-50 p-4 text-sm">
                <p className="font-medium text-slate-900">{b.declineReason}</p>
                {b.declineNote && (
                  <p className="mt-1 whitespace-pre-wrap text-slate-600">“{b.declineNote}”</p>
                )}
              </div>
            )}
            {b.status === 'cancelled' && b.cancelReason && (
              <div className="rounded-xl bg-slate-50 p-4 text-sm">
                <p className="font-medium text-slate-900">Reason</p>
                <p className="mt-1 whitespace-pre-wrap text-slate-600">“{b.cancelReason}”</p>
              </div>
            )}

            {showJoin && (
              <div>
                {canJoin ? (
                  <a
                    href={b.meetingUrl!}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={buttonVariants({
                      variant: 'accent',
                      size: 'lg',
                      className: 'w-full sm:w-auto',
                    })}
                  >
                    Join call <ExternalLink className="h-4 w-4" aria-hidden />
                  </a>
                ) : (
                  <Button size="lg" variant="accent" className="w-full sm:w-auto" disabled>
                    Join call
                  </Button>
                )}
                <p className="mt-2 text-xs text-slate-500">
                  {canJoin
                    ? 'Opens a private Jitsi Meet room in a new tab.'
                    : 'You can join from 10 minutes before the start.'}
                </p>
              </div>
            )}

            {rebook && creator.username && (
              <Link
                href={`/${creator.username}`}
                className={buttonVariants({ variant: 'accent', className: 'w-full sm:w-auto' })}
              >
                Book another time
              </Link>
            )}
          </div>

          <div className="border-t border-slate-100 pt-5 sm:border-l sm:border-t-0 sm:pl-6 sm:pt-0">
            <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">
              Timeline
            </p>
            <Timeline b={b} first={first} tz={tz} />
          </div>
        </div>

        {open && upcoming && (
          <div className="flex flex-col gap-3 border-t border-slate-100 bg-slate-50/70 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            {b.canCancel ? (
              <>
                <p className="text-sm text-slate-600">
                  You can cancel until {formatDay(b.cancelDeadline, tz)} ·{' '}
                  {formatTime(b.cancelDeadline, tz)}.
                </p>
                <Button variant="secondary" onClick={() => setCancelOpen(true)}>
                  Cancel booking
                </Button>
              </>
            ) : (
              <p className="text-sm font-medium text-slate-700">
                Too late to cancel, contact the creator
              </p>
            )}
          </div>
        )}
      </div>

      <p className="mt-4 text-center text-xs text-slate-500">
        Keep this link private: anyone with it can see and cancel this booking.
      </p>

      <CancelBookingModal
        open={cancelOpen}
        busy={cancel.isPending}
        onClose={() => setCancelOpen(false)}
        onConfirm={(reason) => cancel.mutate(reason)}
      />
    </Shell>
  );
}
