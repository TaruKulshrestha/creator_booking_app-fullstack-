'use client';

import { useId } from 'react';
import { Info } from 'lucide-react';
import { FieldError, Input, Label, Select, Switch } from '@/components/ui';
import { cn } from '@/lib/cn';
import type { BookingRules } from '@/lib/types';
import { RULE_OPTIONS, hoursLabel, rulesSummary, type RuleErrors } from './utils';

const hint = 'mt-1.5 text-xs text-slate-500';

function RuleSelect<K extends keyof BookingRules>({
  id,
  label,
  value,
  options,
  error,
  help,
  onChange,
}: {
  id: K;
  label: string;
  value: string;
  options: { value: string; label: string }[];
  error?: string;
  help?: string;
  onChange: (v: string) => void;
}) {
  const errId = `rule-${id}-error`;
  return (
    <div>
      <Label htmlFor={`rule-${id}`}>{label}</Label>
      <Select
        id={`rule-${id}`}
        value={value}
        invalid={!!error}
        aria-describedby={error ? errId : undefined}
        onChange={(e) => onChange(e.target.value)}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </Select>
      {error ? <FieldError id={errId}>{error}</FieldError> : help && <p className={hint}>{help}</p>}
    </div>
  );
}

export function BookingRulesCard({
  rules,
  errors,
  onChange,
}: {
  rules: BookingRules;
  errors: RuleErrors;
  onChange: (rules: BookingRules) => void;
}) {
  const set = <K extends keyof BookingRules>(k: K, v: BookingRules[K]) =>
    onChange({ ...rules, [k]: v });
  const approvalName = useId();
  const limited = rules.maxCallsPerDay != null;

  return (
    <section className="rounded-xl border border-slate-200 bg-white" aria-labelledby="rules-title">
      <div className="border-b border-slate-100 px-5 py-4">
        <h2 id="rules-title" className="text-base text-slate-900">
          Booking rules
        </h2>
        <p className="mt-0.5 text-sm text-slate-500">Control how and when people can book you</p>
      </div>

      <div className="space-y-5 p-5">
        <RuleSelect
          id="minNoticeHours"
          label="Minimum notice"
          value={String(rules.minNoticeHours)}
          options={RULE_OPTIONS.minNoticeHours.map((h) => ({
            value: String(h),
            label: hoursLabel(h),
          }))}
          error={errors.minNoticeHours}
          help={
            rules.minNoticeHours === 0
              ? 'People can book any free time, even right away.'
              : `People can't book less than ${hoursLabel(rules.minNoticeHours)} ahead.`
          }
          onChange={(v) => set('minNoticeHours', Number(v))}
        />

        <RuleSelect
          id="bookingWindowDays"
          label="Booking window"
          value={String(rules.bookingWindowDays)}
          options={RULE_OPTIONS.bookingWindowDays.map((d) => ({
            value: String(d),
            label: `${d} days`,
          }))}
          error={errors.bookingWindowDays}
          help="How far in the future people can book."
          onChange={(v) => set('bookingWindowDays', Number(v))}
        />

        <fieldset>
          <legend className="mb-1.5 block text-sm font-medium text-slate-700">
            Buffer between calls
          </legend>
          <div className="grid grid-cols-2 gap-3">
            {(['bufferBeforeMin', 'bufferAfterMin'] as const).map((k) => (
              <div key={k}>
                <Label htmlFor={`rule-${k}`} className="text-xs font-normal text-slate-500">
                  {k === 'bufferBeforeMin' ? 'Before' : 'After'}
                </Label>
                <Select
                  id={`rule-${k}`}
                  value={String(rules[k])}
                  invalid={!!errors[k]}
                  aria-describedby={errors.bufferAfterMin ? 'rule-buffer-error' : undefined}
                  onChange={(e) => set(k, Number(e.target.value))}
                >
                  {RULE_OPTIONS.bufferMin.map((m) => (
                    <option key={m} value={m}>
                      {m === 0 ? 'None' : `${m} min`}
                    </option>
                  ))}
                </Select>
              </div>
            ))}
          </div>
          {errors.bufferAfterMin || errors.bufferBeforeMin ? (
            <FieldError id="rule-buffer-error">
              {errors.bufferAfterMin ?? errors.bufferBeforeMin}
            </FieldError>
          ) : (
            <p className={hint}>Free time kept around every call.</p>
          )}
        </fieldset>

        <div>
          <Label htmlFor="rule-maxCallsPerDay">Maximum calls per day</Label>
          <div className="flex items-center gap-3">
            <Select
              aria-label="Daily limit"
              className="w-36"
              value={limited ? 'limit' : 'none'}
              onChange={(e) =>
                set(
                  'maxCallsPerDay',
                  e.target.value === 'none' ? null : (rules.maxCallsPerDay ?? 5),
                )
              }
            >
              <option value="none">No limit</option>
              <option value="limit">Limit to</option>
            </Select>
            {limited && (
              <Input
                id="rule-maxCallsPerDay"
                type="number"
                inputMode="numeric"
                min={1}
                max={20}
                className="w-24"
                value={Number.isNaN(rules.maxCallsPerDay) ? '' : String(rules.maxCallsPerDay)}
                invalid={!!errors.maxCallsPerDay}
                aria-describedby="rule-max-help"
                onChange={(e) =>
                  set('maxCallsPerDay', e.target.value === '' ? NaN : Number(e.target.value))
                }
              />
            )}
          </div>
          {errors.maxCallsPerDay ? (
            <FieldError id="rule-max-help">{errors.maxCallsPerDay}</FieldError>
          ) : (
            <p id="rule-max-help" className={hint}>
              {limited
                ? 'Days that reach the limit show as fully booked.'
                : 'People can book every free time in a day.'}
            </p>
          )}
        </div>

        <RuleSelect
          id="slotIntervalMin"
          label="Slot interval"
          value={rules.slotIntervalMin == null ? 'same' : String(rules.slotIntervalMin)}
          options={[
            { value: 'same', label: 'Same as call duration' },
            ...RULE_OPTIONS.slotIntervalMin.map((m) => ({
              value: String(m),
              label: m === 60 ? 'Every hour' : `Every ${m} min`,
            })),
          ]}
          help="How often start times are offered."
          onChange={(v) => set('slotIntervalMin', v === 'same' ? null : Number(v))}
        />

        <fieldset>
          <legend className="mb-2 block text-sm font-medium text-slate-700">Approval</legend>
          <div className="space-y-2">
            {[
              { auto: false, label: 'Review every request' },
              { auto: true, label: 'Auto-accept requests that fit my availability' },
            ].map((o) => (
              <label
                key={String(o.auto)}
                className={cn(
                  'flex cursor-pointer items-start gap-3 rounded-lg border px-3 py-2.5 text-sm transition-colors',
                  rules.autoAccept === o.auto
                    ? 'border-slate-900 bg-slate-50'
                    : 'border-slate-200 hover:border-slate-300',
                )}
              >
                <input
                  type="radio"
                  name={approvalName}
                  className="mt-0.5 h-4 w-4 accent-slate-900"
                  checked={rules.autoAccept === o.auto}
                  onChange={() => set('autoAccept', o.auto)}
                />
                <span className="text-slate-800">{o.label}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <RuleSelect
          id="cancelCutoffHours"
          label="Cancellation cutoff"
          value={String(rules.cancelCutoffHours)}
          options={RULE_OPTIONS.cancelCutoffHours.map((h) => ({
            value: String(h),
            label: `${hoursLabel(h)} before`,
          }))}
          help={`Guests can cancel up to ${hoursLabel(rules.cancelCutoffHours)} before the call.`}
          onChange={(v) => set('cancelCutoffHours', Number(v))}
        />

        <fieldset className="space-y-3">
          <legend className="mb-2 block text-sm font-medium text-slate-700">Guest form</legend>
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm text-slate-700">Require company name</span>
            <Switch
              label="Require company name"
              checked={rules.requireCompany}
              onCheckedChange={(v) => set('requireCompany', v)}
            />
          </div>
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm text-slate-700">Require a note</span>
            <Switch
              label="Require a note"
              checked={rules.requireNote}
              onCheckedChange={(v) => set('requireNote', v)}
            />
          </div>
          {rules.requireNote && (
            <div>
              <Label htmlFor="rule-noteMinLength">Note minimum length</Label>
              <div className="flex items-center gap-2">
                <Input
                  id="rule-noteMinLength"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={200}
                  className="w-24"
                  value={Number.isNaN(rules.noteMinLength) ? '' : String(rules.noteMinLength)}
                  invalid={!!errors.noteMinLength}
                  aria-describedby="rule-note-help"
                  onChange={(e) =>
                    set('noteMinLength', e.target.value === '' ? NaN : Number(e.target.value))
                  }
                />
                <span className="text-sm text-slate-500">characters</span>
              </div>
              {errors.noteMinLength ? (
                <FieldError id="rule-note-help">{errors.noteMinLength}</FieldError>
              ) : (
                <p id="rule-note-help" className={hint}>
                  0 to 200 characters.
                </p>
              )}
            </div>
          )}
        </fieldset>
      </div>

      <p
        className="flex gap-2 border-t border-slate-100 bg-slate-50/70 px-5 py-3.5 text-sm text-slate-700"
        aria-live="polite"
      >
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" aria-hidden />
        <span>
          {rulesSummary(rules)}{' '}
          {rules.autoAccept
            ? 'Requests that fit are confirmed automatically.'
            : 'You review every request.'}
        </span>
      </p>
    </section>
  );
}
