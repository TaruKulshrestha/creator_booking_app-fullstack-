'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { CalendarOff, Check, ChevronLeft, Plus, X } from 'lucide-react';
import { Button, Label, Modal, Select, Skeleton, Switch, Tabs, toast } from '@/components/ui';
import { useAuth } from '@/components/auth/auth-provider';
import { PageHeader } from '@/components/dashboard/page-header';
import { useNavGuard } from '@/components/dashboard/nav-guard';
import { WeeklyHours } from '@/components/availability/weekly-hours';
import { RangeCalendarModal } from '@/components/availability/range-calendar-modal';
import {
  hasErrors,
  sameAvailability,
  validateRules,
  validateWeekly,
  type RuleErrors,
} from '@/components/availability/utils';
import { BookingRulesCard } from '@/components/availability/booking-rules';
import { CallTypesManager } from '@/components/pricing/call-types-manager';
import { useAvailability, useCallTypes } from '@/hooks/queries';
import { ApiError, authApi, errorMessage } from '@/lib/api';
import { availabilityApi, qk } from '@/lib/dashboard-api';
import { formatDateRange, tzLabel } from '@/lib/format';
import type { Availability } from '@/lib/types';

type Tab = 'availability' | 'pricing';
type Pending = { kind: 'tab'; tab: Tab } | { kind: 'href'; href: string };

const COMMON_ZONES = [
  'Asia/Kolkata',
  'Asia/Dubai',
  'Asia/Singapore',
  'Europe/London',
  'America/New_York',
  'America/Los_Angeles',
  'Australia/Sydney',
];

function timeZones(current: string) {
  const all =
    typeof Intl.supportedValuesOf === 'function'
      ? Intl.supportedValuesOf('timeZone')
      : COMMON_ZONES;
  return Array.from(new Set([current, ...COMMON_ZONES, ...all]));
}

export function AvailabilitySettings() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const tab: Tab = params.get('tab') === 'pricing' ? 'pricing' : 'availability';
  const qc = useQueryClient();
  const { setUser } = useAuth();
  const { setBlocker } = useNavGuard();

  const { data: saved, isLoading, isError, refetch } = useAvailability();
  const [draft, setDraft] = useState<Availability | null>(null);
  const [saving, setSaving] = useState(false);
  const [justSaved, setJustSaved] = useState(false);
  const [pending, setPending] = useState<Pending | null>(null);
  const [calendarOpen, setCalendarOpen] = useState(false);

  const callTypes = useCallTypes();
  const [serverRuleErrors, setServerRuleErrors] = useState<RuleErrors>({});
  const [togglingAuto, setTogglingAuto] = useState(false);

  const current = draft ?? saved;
  const dirty = !!draft && !!saved && !sameAvailability(draft, saved);
  const errors = useMemo(() => (current ? validateWeekly(current.weekly) : {}), [current]);
  const ruleErrors = useMemo<RuleErrors>(
    () =>
      current
        ? {
            ...serverRuleErrors,
            ...validateRules(current.rules, current.weekly, callTypes.data ?? []),
          }
        : {},
    [current, callTypes.data, serverRuleErrors],
  );
  const invalid = hasErrors(errors) || Object.keys(ruleErrors).length > 0;

  const edit = (fn: (a: Availability) => Availability) => {
    if (!current) return;
    setDraft(fn(current));
    setJustSaved(false);
    setServerRuleErrors({});
  };

  /** Header switch: part of the unsaved changes while editing, saved at once otherwise. */
  const toggleAutoAccept = async (on: boolean) => {
    if (!saved) return;
    if (draft) {
      edit((a) => ({ ...a, rules: { ...a.rules, autoAccept: on } }));
      return;
    }
    setTogglingAuto(true);
    try {
      const { availability } = await availabilityApi.save({
        ...saved,
        rules: { ...saved.rules, autoAccept: on },
      });
      qc.setQueryData(qk.availability, availability);
      toast.success(
        on ? 'Auto-accept is on. Requests that fit are confirmed.' : 'Auto-accept is off',
      );
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setTogglingAuto(false);
    }
  };

  const goTab = useCallback(
    (t: Tab) => router.replace(`${pathname}?tab=${t}`, { scroll: false }),
    [router, pathname],
  );

  const save = async (): Promise<boolean> => {
    if (!draft) return true;
    if (invalid) {
      toast.error('Fix the highlighted fields before saving');
      return false;
    }
    setSaving(true);
    try {
      const { availability } = await availabilityApi.save(draft);
      qc.setQueryData(qk.availability, availability);
      setDraft(null);
      setJustSaved(true);
      setTimeout(() => setJustSaved(false), 2000);
      toast.success('Availability saved');
      if (saved && availability.timezone !== saved.timezone) {
        const { user } = await authApi.me();
        setUser(user);
      }
      return true;
    } catch (err) {
      if (err instanceof ApiError) {
        const fromServer: RuleErrors = {};
        for (const [k, m] of Object.entries(err.fields)) {
          if (k.startsWith('rules.')) fromServer[k.slice(6) as keyof RuleErrors] = m;
        }
        setServerRuleErrors(fromServer);
      }
      toast.error(errorMessage(err));
      return false;
    } finally {
      setSaving(false);
    }
  };

  const proceed = (p: Pending) => {
    if (p.kind === 'tab') goTab(p.tab);
    else router.push(p.href);
  };

  // Block sidebar navigation while there are unsaved changes
  useEffect(() => {
    if (!dirty) {
      setBlocker(null);
      return;
    }
    setBlocker((href) => {
      if (href === pathname) return false;
      setPending({ kind: 'href', href });
      return true;
    });
    return () => setBlocker(null);
  }, [dirty, pathname, setBlocker]);

  // Warn on reload / closing the tab
  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [dirty]);

  const changeTab = (t: Tab) => {
    if (t === tab) return;
    if (dirty && t === 'pricing') setPending({ kind: 'tab', tab: t });
    else goTab(t);
  };

  return (
    <div className={dirty ? 'pb-24' : undefined}>
      <PageHeader
        breadcrumb={
          <Link
            href="/dashboard/bookings"
            onClick={(e) => {
              if (dirty) {
                e.preventDefault();
                setPending({ kind: 'href', href: '/dashboard/bookings' });
              }
            }}
            className="inline-flex items-center gap-1 text-sm font-medium text-slate-500 hover:text-slate-900"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden /> Bookings
          </Link>
        }
        title="Availability & pricing"
        subtitle="Choose when people can book you and what each call costs"
        actions={
          current && (
            <div className="flex items-center gap-3 rounded-lg border border-slate-200 bg-white px-3 py-2">
              <span id="auto-accept-label" className="text-sm font-medium text-slate-800">
                Auto-accept
              </span>
              <Switch
                label="Auto-accept"
                checked={current.rules.autoAccept}
                disabled={togglingAuto}
                onCheckedChange={(v) => void toggleAutoAccept(v)}
              />
            </div>
          )
        }
      />

      <Tabs
        ariaLabel="Settings sections"
        className="mb-6"
        value={tab}
        onChange={changeTab}
        items={[
          { value: 'availability', label: 'Availability' },
          { value: 'pricing', label: 'Pricing' },
        ]}
      />

      {tab === 'pricing' ? (
        <CallTypesManager />
      ) : isLoading || !current ? (
        isError ? (
          <div className="rounded-xl border border-slate-200 bg-white p-6 text-center">
            <p className="text-slate-700">Couldn&apos;t load your availability.</p>
            <Button variant="secondary" className="mt-3" onClick={() => refetch()}>
              Try again
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
            <Skeleton className="h-[480px]" />
            <Skeleton className="h-64" />
          </div>
        )
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
          <section
            className="rounded-xl border border-slate-200 bg-white"
            aria-labelledby="weekly-title"
          >
            <div className="border-b border-slate-100 px-5 py-4">
              <h2 id="weekly-title" className="text-base text-slate-900">
                Weekly hours
              </h2>
              <p className="mt-0.5 text-sm text-slate-500">Set when people can book you</p>
            </div>
            <WeeklyHours
              weekly={current.weekly}
              errors={errors}
              onChange={(weekly) => edit((a) => ({ ...a, weekly }))}
            />
          </section>

          <div className="space-y-6">
            <section className="rounded-xl border border-slate-200 bg-white p-5">
              <div>
                <Label htmlFor="tz">Time zone</Label>
                <Select
                  id="tz"
                  value={current.timezone}
                  onChange={(e) => edit((a) => ({ ...a, timezone: e.target.value }))}
                >
                  {timeZones(current.timezone).map((z) => (
                    <option key={z} value={z}>
                      {z.replace(/_/g, ' ')}
                    </option>
                  ))}
                </Select>
                <p className="mt-1.5 text-xs text-slate-500">
                  Your hours are in {tzLabel(current.timezone)}
                </p>
              </div>
            </section>

            <BookingRulesCard
              rules={current.rules}
              errors={ruleErrors}
              onChange={(rules) => edit((a) => ({ ...a, rules }))}
            />

            <section
              className="rounded-xl border border-slate-200 bg-white"
              aria-labelledby="unavailable-title"
            >
              <div className="border-b border-slate-100 px-5 py-4">
                <h2 id="unavailable-title" className="text-base text-slate-900">
                  Unavailable days
                </h2>
                <p className="mt-0.5 text-sm text-slate-500">Block dates when you&apos;re away</p>
              </div>
              <div className="p-5">
                {current.unavailable.length === 0 ? (
                  <p className="flex items-center gap-2 text-sm text-slate-500">
                    <CalendarOff className="h-4 w-4" aria-hidden /> No blocked days
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {current.unavailable.map((u, i) => (
                      <li
                        key={`${u.from}-${u.to}-${i}`}
                        className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm"
                      >
                        <span className="min-w-0 truncate">
                          <span className="font-medium text-slate-900">
                            {formatDateRange(u.from, u.to)}
                          </span>
                          {u.reason && <span className="text-slate-500"> · {u.reason}</span>}
                        </span>
                        <button
                          type="button"
                          aria-label={`Remove ${formatDateRange(u.from, u.to)}`}
                          onClick={() =>
                            edit((a) => ({
                              ...a,
                              unavailable: a.unavailable.filter((_, k) => k !== i),
                            }))
                          }
                          className="rounded-md p-1 text-slate-500 hover:bg-red-50 hover:text-red-600"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                <Button
                  variant="secondary"
                  className="mt-4 w-full"
                  onClick={() => setCalendarOpen(true)}
                >
                  <Plus className="h-4 w-4" aria-hidden /> Add unavailable days
                </Button>
              </div>
            </section>

            {!dirty && (
              <Button className="w-full" variant="secondary" disabled aria-live="polite">
                {justSaved ? (
                  <>
                    <Check className="h-4 w-4 text-emerald-600" aria-hidden /> Saved
                  </>
                ) : (
                  'All changes saved'
                )}
              </Button>
            )}
          </div>
        </div>
      )}

      {/* Sticky unsaved changes bar */}
      {dirty && tab === 'availability' && (
        <div
          className="fixed inset-x-0 bottom-0 z-30 animate-slide-up border-t border-slate-200 bg-white/95 backdrop-blur lg:left-[260px]"
          role="region"
          aria-label="Unsaved changes"
        >
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
            <p className="text-sm font-medium text-slate-700">You have unsaved changes</p>
            <div className="flex gap-2">
              <Button variant="secondary" onClick={() => setDraft(null)} disabled={saving}>
                Discard
              </Button>
              <Button onClick={() => void save()} loading={saving} disabled={invalid}>
                Save availability
              </Button>
            </div>
          </div>
        </div>
      )}

      <RangeCalendarModal
        open={calendarOpen}
        tz={current?.timezone ?? 'Asia/Kolkata'}
        onClose={() => setCalendarOpen(false)}
        onAdd={(range) => {
          edit((a) => ({
            ...a,
            unavailable: [...a.unavailable, range].sort((x, y) => x.from.localeCompare(y.from)),
          }));
          setCalendarOpen(false);
        }}
      />

      <Modal
        open={!!pending}
        onClose={() => setPending(null)}
        size="sm"
        title="Save your changes?"
        description="You've made changes to your availability that haven't been saved."
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => {
                const p = pending!;
                setPending(null);
                setDraft(null);
                setBlocker(null);
                proceed(p);
              }}
            >
              Discard
            </Button>
            <Button
              loading={saving}
              data-autofocus
              onClick={async () => {
                const p = pending!;
                if (await save()) {
                  setPending(null);
                  setBlocker(null);
                  proceed(p);
                }
              }}
            >
              Save availability
            </Button>
          </>
        }
      />
    </div>
  );
}
