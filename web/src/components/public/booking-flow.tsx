'use client';

import { useMemo, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowLeft, CalendarDays, CalendarX2, CheckCircle2, Clock } from 'lucide-react';
import Link from 'next/link';
import {
  Button,
  FieldError,
  Input,
  Label,
  Skeleton,
  Textarea,
  buttonVariants,
  toast,
} from '@/components/ui';
import { ModeIcon } from '@/components/bookings/parts';
import { ApiError, errorMessage } from '@/lib/api';
import {
  publicApi,
  type BookingForm,
  type CreatedBooking,
  type PublicCallType,
  type PublicCreator,
  type Slot,
} from '@/lib/public-api';
import {
  durationLabel,
  formatDateKey,
  formatInr,
  formatSlot,
  formatTime,
  tzLabel,
} from '@/lib/format';
import { cn } from '@/lib/cn';

type Step = 'call' | 'time' | 'details' | 'done';

function visitorTz() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata';
  } catch {
    return 'Asia/Kolkata';
  }
}

function Steps({ step }: { step: Step }) {
  const items: [Step, string][] = [
    ['call', 'Choose a call'],
    ['time', 'Pick a time'],
    ['details', 'Your details'],
  ];
  const index = items.findIndex(([s]) => s === step);
  return (
    <ol className="mb-6 flex items-center gap-2 text-sm" aria-label="Booking steps">
      {items.map(([s, label], i) => (
        <li
          key={s}
          className="flex items-center gap-2"
          aria-current={i === index ? 'step' : undefined}
        >
          <span
            className={cn(
              'flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold',
              i < index && 'bg-accent text-white',
              i === index && 'bg-slate-900 text-white',
              i > index && 'bg-slate-200 text-slate-500',
            )}
          >
            {i < index ? '✓' : i + 1}
          </span>
          <span
            className={cn(
              'hidden sm:inline',
              i === index ? 'font-medium text-slate-900' : 'text-slate-500',
            )}
          >
            {label}
          </span>
          {i < items.length - 1 && (
            <span className="mx-1 h-px w-6 bg-slate-300 sm:w-10" aria-hidden />
          )}
        </li>
      ))}
    </ol>
  );
}

/* ---------------- Step 1 ---------------- */

function ChooseCall({
  callTypes,
  onPick,
}: {
  callTypes: PublicCallType[];
  onPick: (c: PublicCallType) => void;
}) {
  if (callTypes.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
        <CalendarX2 className="mx-auto h-8 w-8 text-slate-500" aria-hidden />
        <p className="mt-3 font-medium text-slate-900">No calls available right now</p>
        <p className="mt-1 text-sm text-slate-500">Check back soon.</p>
      </div>
    );
  }
  return (
    <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      {callTypes.map((c) => (
        <li
          key={c.id}
          className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 transition-shadow hover:shadow-md"
        >
          <div className="flex items-start justify-between gap-3">
            <h3 className="text-lg text-slate-900">{c.title}</h3>
            <span className="shrink-0 text-lg font-semibold text-slate-900">
              {formatInr(c.priceInr, { free: true })}
            </span>
          </div>
          <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-500">
            <Clock className="h-3.5 w-3.5" aria-hidden /> {durationLabel(c.durationMin)} ·{' '}
            <ModeIcon mode={c.mode} /> {c.mode === 'video' ? 'Video call' : 'Voice call'}
          </p>
          {c.description && (
            <p className="mt-3 text-sm leading-relaxed text-slate-600">{c.description}</p>
          )}
          <Button
            variant="accent"
            className="mt-5 w-full sm:mt-auto sm:w-auto sm:self-start"
            style={{ marginTop: c.description ? '1.25rem' : undefined }}
            onClick={() => onPick(c)}
          >
            Book
          </Button>
        </li>
      ))}
    </ul>
  );
}

/* ---------------- Step 2 ---------------- */

function PickTime({
  username,
  callType,
  tz,
  selected,
  onSelect,
  onContinue,
  onUnavailable,
}: {
  onUnavailable: () => void;
  username: string;
  callType: PublicCallType;
  tz: string;
  selected: Slot | null;
  onSelect: (s: Slot) => void;
  onContinue: () => void;
}) {
  const [date, setDate] = useState<string | null>(null);
  const days = useQuery({
    queryKey: ['public-days', username, callType.id, tz],
    queryFn: () => publicApi.days(username, callType.id, tz, 14),
  });
  const activeDate = date ?? days.data?.days.find((d) => d.available)?.date ?? null;
  const slots = useQuery({
    queryKey: ['public-slots', username, callType.id, activeDate, tz],
    queryFn: () => publicApi.slots(username, callType.id, activeDate!, tz),
    enabled: !!activeDate,
  });

  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg text-slate-900">Pick a date</h2>
        <p className="text-sm text-slate-500">Times shown in {tzLabel(tz)}</p>
      </div>

      {days.isLoading ? (
        <div className="mt-3 flex gap-2 overflow-hidden">
          {Array.from({ length: 7 }, (_, i) => (
            <Skeleton key={i} className="h-20 w-16 shrink-0 rounded-xl" />
          ))}
        </div>
      ) : days.isError ? (
        <div
          className="mt-3 rounded-xl border border-red-100 bg-red-50 p-4 text-sm text-red-700"
          role="alert"
        >
          {days.error instanceof ApiError && days.error.code === 'CALL_TYPE_NOT_FOUND' ? (
            <>
              This call is no longer available.{' '}
              <button type="button" onClick={onUnavailable} className="font-medium underline">
                See the calls on offer
              </button>
            </>
          ) : (
            <>
              Couldn&apos;t load dates. {errorMessage(days.error)}{' '}
              <button
                type="button"
                onClick={() => days.refetch()}
                className="font-medium underline"
              >
                Try again
              </button>
            </>
          )}
        </div>
      ) : (
        <div
          className="-mx-1 mt-3 flex gap-2 overflow-x-auto px-1 pb-2"
          role="listbox"
          aria-label="Available dates"
        >
          {days.data!.days.map((d) => {
            const dt = new Date(`${d.date}T12:00:00Z`);
            const isActive = d.date === activeDate;
            return (
              <button
                key={d.date}
                type="button"
                role="option"
                aria-selected={isActive}
                disabled={!d.available}
                onClick={() => setDate(d.date)}
                aria-label={`${formatDateKey(d.date)}${d.available ? `, ${d.slots} times available` : d.fullyBooked ? ', fully booked' : ', unavailable'}`}
                className={cn(
                  'flex w-16 shrink-0 flex-col items-center rounded-xl border py-2.5 transition-colors',
                  isActive && 'border-accent bg-accent text-white',
                  !isActive &&
                    d.available &&
                    'border-slate-200 bg-white text-slate-900 hover:border-slate-400',
                  !d.available && 'cursor-not-allowed border-slate-100 bg-slate-50 text-slate-300',
                )}
              >
                <span className="text-[11px] font-semibold uppercase">
                  {dt.toLocaleDateString('en-GB', { weekday: 'short', timeZone: 'UTC' })}
                </span>
                <span className="text-xl font-semibold tabular-nums">{dt.getUTCDate()}</span>
                <span className={cn('text-[11px]', d.fullyBooked && 'font-medium text-slate-500')}>
                  {d.fullyBooked
                    ? 'Full'
                    : dt.toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' })}
                </span>
              </button>
            );
          })}
        </div>
      )}

      <h2 className="mt-6 text-lg text-slate-900">
        {activeDate ? formatDateKey(activeDate) : 'Pick a time'}
      </h2>
      {days.isError ? null : !days.isLoading && !activeDate ? (
        <div className="mt-3 rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
          No times available in the next 14 days. Please check back later.
        </div>
      ) : slots.isLoading || days.isLoading ? (
        <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4">
          {Array.from({ length: 8 }, (_, i) => (
            <Skeleton key={i} className="h-11 rounded-lg" />
          ))}
        </div>
      ) : slots.data && slots.data.length === 0 ? (
        <p className="mt-3 text-sm text-slate-500">No times left on this day. Pick another date.</p>
      ) : (
        <div
          className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4"
          role="listbox"
          aria-label="Available times"
        >
          {slots.data?.map((s) => {
            const isSel = selected?.startAt === s.startAt;
            return (
              <button
                key={s.startAt}
                type="button"
                role="option"
                aria-selected={isSel}
                onClick={() => onSelect(s)}
                className={cn(
                  'h-11 rounded-lg border text-sm font-medium tabular-nums transition-colors',
                  isSel
                    ? 'border-accent bg-accent text-white'
                    : 'border-slate-200 bg-white text-slate-800 hover:border-accent hover:text-accent',
                )}
              >
                {formatTime(s.startAt, tz)}
              </button>
            );
          })}
        </div>
      )}

      <div className="mt-6 flex justify-end">
        <Button variant="accent" size="lg" disabled={!selected} onClick={onContinue}>
          Continue
        </Button>
      </div>
    </div>
  );
}

/* ---------------- Step 3 ---------------- */

function detailsSchema(form: BookingForm) {
  return z.object({
    name: z.string().trim().min(2, 'Enter your name').max(80, 'Name must be 80 characters or less'),
    email: z.string().trim().pipe(z.email('Enter a valid email address')),
    company: form.requireCompany
      ? z
          .string()
          .trim()
          .min(1, 'Enter your company name')
          .max(80, 'Company must be 80 characters or less')
      : z.string().trim().max(80, 'Company must be 80 characters or less'),
    note: form.requireNote
      ? z
          .string()
          .trim()
          .min(1, 'Add a short note')
          .min(
            form.noteMinLength,
            `Tell them a bit more (at least ${form.noteMinLength} characters)`,
          )
          .max(500, 'Keep it under 500 characters')
      : z.string().trim().max(500, 'Keep it under 500 characters'),
  });
}
type Details = z.infer<ReturnType<typeof detailsSchema>>;

function Summary({
  creator,
  callType,
  slot,
  tz,
}: {
  creator: PublicCreator;
  callType: PublicCallType;
  slot: Slot;
  tz: string;
}) {
  return (
    <aside
      className="h-fit rounded-2xl border border-slate-200 bg-white p-5 lg:sticky lg:top-6"
      aria-label="Booking summary"
    >
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Summary</p>
      <p className="mt-2 text-base font-semibold text-slate-900">{callType.title}</p>
      <p className="text-sm text-slate-500">with {creator.name}</p>
      <dl className="mt-4 space-y-3 text-sm">
        <div className="flex items-start gap-2.5">
          <CalendarDays className="mt-0.5 h-4 w-4 text-slate-500" aria-hidden />
          <div>
            <dt className="sr-only">Date and time</dt>
            <dd className="text-slate-800">{formatSlot(slot.startAt, slot.endAt, tz)}</dd>
            <dd className="text-xs text-slate-500">{tzLabel(tz)}</dd>
          </div>
        </div>
        <div className="flex items-center gap-2.5">
          <Clock className="h-4 w-4 text-slate-500" aria-hidden />
          <dt className="sr-only">Duration</dt>
          <dd className="inline-flex items-center gap-1.5 text-slate-800">
            {durationLabel(callType.durationMin)} · <ModeIcon mode={callType.mode} />{' '}
            {callType.mode === 'video' ? 'Video' : 'Voice'}
          </dd>
        </div>
      </dl>
      <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-4">
        <span className="text-sm text-slate-500">Price</span>
        <span className="text-lg font-semibold text-slate-900">
          {formatInr(callType.priceInr, { free: true })}
        </span>
      </div>
      <p className="mt-3 text-xs text-slate-500">
        You won&apos;t be charged now. {creator.name.split(' ')[0]} confirms the request first.
      </p>
    </aside>
  );
}

function DetailsForm({
  form,
  onSubmit,
}: {
  form: BookingForm;
  onSubmit: (d: Details, setFieldError: (k: keyof Details, m: string) => void) => Promise<void>;
}) {
  const schema = useMemo(() => detailsSchema(form), [form]);
  const {
    register,
    handleSubmit,
    control,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<Details>({
    resolver: zodResolver(schema),
    defaultValues: { name: '', email: '', company: '', note: '' },
  });
  const note = useWatch({ control, name: 'note' }) ?? '';

  return (
    <form
      onSubmit={handleSubmit((d) => onSubmit(d, (k, m) => setError(k, { message: m })))}
      noValidate
      className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6"
    >
      <h2 className="text-lg text-slate-900">Your details</h2>
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <div>
          <Label htmlFor="g-name">Name</Label>
          <Input
            id="g-name"
            autoComplete="name"
            invalid={!!errors.name}
            aria-describedby="g-name-err"
            data-autofocus
            {...register('name')}
          />
          <FieldError id="g-name-err">{errors.name?.message}</FieldError>
        </div>
        <div>
          <Label htmlFor="g-email">Email</Label>
          <Input
            id="g-email"
            type="email"
            autoComplete="email"
            invalid={!!errors.email}
            aria-describedby="g-email-err"
            {...register('email')}
          />
          <FieldError id="g-email-err">{errors.email?.message}</FieldError>
        </div>
      </div>
      <div>
        <Label htmlFor="g-company" optional={!form.requireCompany}>
          Company
        </Label>
        <Input
          id="g-company"
          autoComplete="organization"
          invalid={!!errors.company}
          aria-describedby="g-company-err"
          aria-required={form.requireCompany || undefined}
          {...register('company')}
        />
        <FieldError id="g-company-err">{errors.company?.message}</FieldError>
      </div>
      <div>
        <div className="mb-1.5 flex items-baseline justify-between">
          <Label htmlFor="g-note" className="mb-0" optional={!form.requireNote}>
            What would you like to discuss?
          </Label>
          <span
            className={cn(
              'text-xs tabular-nums',
              note.trim().length > 500 ? 'text-red-600' : 'text-slate-500',
            )}
          >
            {note.trim().length}/500
          </span>
        </div>
        <Textarea
          id="g-note"
          rows={5}
          maxLength={500}
          invalid={!!errors.note}
          aria-describedby="g-note-err"
          placeholder="A little context helps them prepare."
          aria-required={form.requireNote || undefined}
          {...register('note')}
        />
        {form.requireNote && form.noteMinLength > 0 && !errors.note && (
          <p className="mt-1.5 text-xs text-slate-500">At least {form.noteMinLength} characters</p>
        )}
        <FieldError id="g-note-err">{errors.note?.message}</FieldError>
      </div>
      <FieldError>{errors.root?.message}</FieldError>
      <Button
        type="submit"
        variant="accent"
        size="lg"
        className="w-full sm:w-auto"
        loading={isSubmitting}
      >
        {form.autoAccept ? 'Book call' : 'Send request'}
      </Button>
    </form>
  );
}

/* ---------------- Flow ---------------- */

export function BookingFlow({
  creator,
  callTypes,
  bookingForm,
}: {
  creator: PublicCreator;
  callTypes: PublicCallType[];
  bookingForm: BookingForm;
}) {
  const qc = useQueryClient();
  const router = useRouter();
  const [step, setStep] = useState<Step>('call');
  const [callType, setCallType] = useState<PublicCallType | null>(null);
  const [slot, setSlot] = useState<Slot | null>(null);
  const [tz, setTz] = useState('Asia/Kolkata');
  const [result, setResult] = useState<(CreatedBooking & { statusUrl: string }) | null>(null);
  const topRef = useRef<HTMLDivElement>(null);
  const first = useMemo(() => creator.name.split(' ')[0], [creator.name]);

  const go = (s: Step) => {
    setStep(s);
    topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const submit = async (d: Details, setFieldError: (k: keyof Details, m: string) => void) => {
    if (!callType || !slot) return;
    try {
      const { booking, statusUrl } = await publicApi.book(creator.username, {
        callTypeId: callType.id,
        startAt: slot.startAt,
        guest: {
          name: d.name.trim(),
          email: d.email.trim(),
          company: d.company.trim(),
          note: d.note.trim(),
        },
      });
      setResult({ ...booking, statusUrl });
      go('done');
    } catch (err) {
      if (err instanceof ApiError && err.code === 'SLOT_TAKEN') {
        toast.error('That time was just booked, please pick another');
        setSlot(null);
        void qc.invalidateQueries({ queryKey: ['public-slots', creator.username, callType.id] });
        void qc.invalidateQueries({ queryKey: ['public-days', creator.username, callType.id] });
        go('time');
        return;
      }
      if (err instanceof ApiError && Object.keys(err.fields).length) {
        for (const [k, m] of Object.entries(err.fields))
          setFieldError(k.replace('guest.', '') as keyof Details, m);
        return;
      }
      toast.error(errorMessage(err));
    }
  };

  if (step === 'done' && result) {
    return (
      <div
        ref={topRef}
        className="mx-auto max-w-lg animate-slide-up rounded-2xl border border-slate-200 bg-white p-8 text-center"
      >
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50">
          <CheckCircle2 className="h-8 w-8 text-emerald-600" aria-hidden />
        </div>
        <h2 className="mt-4 text-2xl text-slate-900" role="status">
          {result.status === 'confirmed' ? "You're booked!" : 'Request sent!'}
        </h2>
        <p className="mt-2 text-slate-600">
          {result.status === 'confirmed'
            ? `Your call with ${first} is confirmed. The joining link is on the way to `
            : `${first} will confirm within 24 hours. You'll get an email at `}
          <span className="font-medium text-slate-900">{result.guestEmail}</span>.
        </p>
        <div className="mt-6 rounded-xl bg-slate-50 p-4 text-left text-sm">
          <p className="font-medium text-slate-900">{result.title}</p>
          <p className="mt-1 text-slate-600">
            {formatSlot(result.startAt, result.endAt, tz)} ({tzLabel(tz)})
          </p>
          <p className="mt-1 text-slate-600">{formatInr(result.priceInr, { free: true })}</p>
        </div>
        <div className="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Link href={result.statusUrl} className={buttonVariants({ variant: 'accent' })}>
            Track your booking
          </Link>
          <Button
            variant="secondary"
            onClick={() => {
              setResult(null);
              setSlot(null);
              setCallType(null);
              go('call');
            }}
          >
            Book another call
          </Button>
        </div>
        <p className="mt-3 text-xs text-slate-500">
          This private link is also in your email. Use it to check the status or cancel.
        </p>
      </div>
    );
  }

  return (
    <div ref={topRef} className="scroll-mt-6">
      <Steps step={step} />
      {step !== 'call' && (
        <button
          type="button"
          onClick={() => go(step === 'details' ? 'time' : 'call')}
          className="mb-4 inline-flex items-center gap-1 text-sm font-medium text-slate-500 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden /> Back
        </button>
      )}

      {step === 'call' && (
        <div key="call" className="animate-step-in">
          <h2 className="mb-4 text-lg text-slate-900">Choose a call</h2>
          <ChooseCall
            callTypes={callTypes}
            onPick={(c) => {
              setCallType(c);
              setSlot(null);
              setTz(visitorTz());
              go('time');
            }}
          />
        </div>
      )}

      {step === 'time' && callType && (
        <div key="time" className="animate-step-in">
          <div className="mb-5 flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm">
            <span className="font-medium text-slate-900">{callType.title}</span>
            <span className="text-slate-500">
              {durationLabel(callType.durationMin)} · {formatInr(callType.priceInr, { free: true })}
            </span>
          </div>
          <PickTime
            username={creator.username}
            callType={callType}
            tz={tz}
            selected={slot}
            onSelect={setSlot}
            onContinue={() => go('details')}
            onUnavailable={() => {
              setCallType(null);
              go('call');
              router.refresh();
            }}
          />
        </div>
      )}

      {step === 'details' && callType && slot && (
        <div
          key="details"
          className="grid animate-step-in gap-6 lg:grid-cols-[minmax(0,1fr)_300px]"
        >
          <div className="order-2 lg:order-1">
            <DetailsForm form={bookingForm} onSubmit={submit} />
          </div>
          <div className="order-1 lg:order-2">
            <Summary creator={creator} callType={callType} slot={slot} tz={tz} />
          </div>
        </div>
      )}
    </div>
  );
}
