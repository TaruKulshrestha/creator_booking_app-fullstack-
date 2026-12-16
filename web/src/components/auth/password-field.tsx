'use client';

import { forwardRef, useState } from 'react';
import { Check, Eye, EyeOff } from 'lucide-react';
import { Input, type InputProps } from '@/components/ui';
import { cn } from '@/lib/cn';
import { PASSWORD_RULES, passwordStrength } from '@/lib/password';

export const PasswordInput = forwardRef<HTMLInputElement, Omit<InputProps, 'type' | 'suffix'>>(
  function PasswordInput(props, ref) {
    const [visible, setVisible] = useState(false);
    return (
      <Input
        ref={ref}
        type={visible ? 'text' : 'password'}
        suffix={
          <button
            type="button"
            onClick={() => setVisible((v) => !v)}
            aria-label={visible ? 'Hide password' : 'Show password'}
            aria-pressed={visible}
            className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        }
        {...props}
      />
    );
  },
);

const strengthStyle = {
  empty: { width: '0%', color: 'bg-slate-200', label: '' },
  weak: { width: '33%', color: 'bg-red-500', label: 'Weak' },
  okay: { width: '66%', color: 'bg-amber-500', label: 'Okay' },
  strong: { width: '100%', color: 'bg-emerald-500', label: 'Strong' },
};

export function PasswordChecklist({ password, id }: { password: string; id?: string }) {
  const strength = passwordStrength(password);
  const s = strengthStyle[strength];
  return (
    <div id={id} className="mt-3 space-y-3">
      <div>
        <div className="flex items-center justify-between text-xs">
          <span className="text-slate-500">Password strength</span>
          <span
            className={cn(
              'font-medium',
              strength === 'weak' && 'text-red-600',
              strength === 'okay' && 'text-amber-700',
              strength === 'strong' && 'text-emerald-700',
            )}
            aria-live="polite"
          >
            {s.label}
          </span>
        </div>
        <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-100">
          <div
            className={cn('h-full rounded-full transition-all duration-300', s.color)}
            style={{ width: s.width }}
          />
        </div>
      </div>
      <ul className="space-y-1.5 text-sm" aria-label="Password requirements">
        {PASSWORD_RULES.map((rule) => {
          const ok = rule.test(password);
          return (
            <li
              key={rule.id}
              className={cn(
                'flex items-center gap-2 transition-colors',
                ok ? 'text-emerald-700' : 'text-slate-500',
              )}
            >
              <span
                className={cn(
                  'flex h-4 w-4 items-center justify-center rounded-full border transition-colors',
                  ok ? 'border-emerald-600 bg-emerald-600 text-white' : 'border-slate-300',
                )}
                aria-hidden
              >
                {ok && <Check className="h-3 w-3" strokeWidth={3} />}
              </span>
              {rule.label}
              <span className="sr-only">{ok ? '(done)' : '(not yet)'}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
