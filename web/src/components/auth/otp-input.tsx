'use client';

import { useEffect, useRef } from 'react';
import { cn } from '@/lib/cn';

const LENGTH = 6;

/**
 * Six single-digit boxes: auto-advance, Backspace moves back, arrow keys move,
 * pasting a 6 digit code fills every box. Calls onComplete when all boxes are filled.
 */
export function OtpInput({
  value,
  onChange,
  onComplete,
  invalid,
  disabled,
  shake,
  describedBy,
}: {
  value: string[];
  onChange: (digits: string[]) => void;
  onComplete?: (code: string) => void;
  invalid?: boolean;
  disabled?: boolean;
  /** change this number to replay the shake animation */
  shake?: number;
  describedBy?: string;
}) {
  const refs = useRef<(HTMLInputElement | null)[]>([]);

  // Focus the first box on mount and after every failed attempt (shake)
  useEffect(() => {
    refs.current[0]?.focus();
  }, [shake]);

  const update = (next: string[], focusIndex?: number) => {
    onChange(next);
    if (focusIndex !== undefined) refs.current[Math.min(focusIndex, LENGTH - 1)]?.focus();
    if (next.every((d) => d !== '')) onComplete?.(next.join(''));
  };

  const handleChange = (i: number, raw: string) => {
    const digits = raw.replace(/\D/g, '');
    if (!digits) {
      const next = [...value];
      next[i] = '';
      onChange(next);
      return;
    }
    // Typing or autofill of several digits into one box spreads them forward
    const next = [...value];
    let j = i;
    for (const d of digits) {
      if (j >= LENGTH) break;
      next[j] = d;
      j += 1;
    }
    update(next, j);
  };

  const handleKeyDown = (i: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace') {
      e.preventDefault();
      const next = [...value];
      if (next[i]) {
        next[i] = '';
        onChange(next);
      } else if (i > 0) {
        next[i - 1] = '';
        onChange(next);
        refs.current[i - 1]?.focus();
      }
    } else if (e.key === 'ArrowLeft' && i > 0) {
      e.preventDefault();
      refs.current[i - 1]?.focus();
    } else if (e.key === 'ArrowRight' && i < LENGTH - 1) {
      e.preventDefault();
      refs.current[i + 1]?.focus();
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const digits = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, LENGTH);
    if (!digits) return;
    e.preventDefault();
    const next = Array.from({ length: LENGTH }, (_, k) => digits[k] ?? '');
    update(next, digits.length);
  };

  return (
    <div
      key={shake}
      className={cn('flex justify-between gap-2 sm:gap-3', shake ? 'animate-shake' : undefined)}
      role="group"
      aria-label="6 digit code"
    >
      {Array.from({ length: LENGTH }, (_, i) => (
        <input
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          type="text"
          inputMode="numeric"
          autoComplete={i === 0 ? 'one-time-code' : 'off'}
          pattern="[0-9]*"
          maxLength={LENGTH}
          aria-label={`Digit ${i + 1}`}
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
          disabled={disabled}
          value={value[i] ?? ''}
          onChange={(e) => handleChange(i, e.target.value)}
          onKeyDown={(e) => handleKeyDown(i, e)}
          onPaste={handlePaste}
          onFocus={(e) => e.target.select()}
          className={cn(
            'h-12 w-full min-w-0 rounded-lg border bg-white text-center text-lg font-semibold tabular-nums text-slate-900 transition-colors focus:outline-none focus:ring-3 sm:h-14 sm:text-xl',
            invalid
              ? 'border-red-500 focus:ring-red-500/15'
              : 'border-slate-200 focus:border-accent focus:ring-accent/15',
          )}
        />
      ))}
    </div>
  );
}
