'use client';

import { Check } from 'lucide-react';
import { ACCENTS } from '@/lib/constants';
import { cn } from '@/lib/cn';

export function AccentPicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (accent: string) => void;
}) {
  return (
    <div role="radiogroup" aria-label="Accent colour" className="flex flex-wrap gap-3">
      {ACCENTS.map((a) => {
        const selected = a.value === value;
        return (
          <button
            key={a.value}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={a.name}
            title={a.name}
            onClick={() => onChange(a.value)}
            className={cn(
              'flex h-10 w-10 items-center justify-center rounded-full ring-offset-2 transition-shadow focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent',
              selected ? 'ring-2 ring-slate-900' : 'hover:ring-2 hover:ring-slate-300',
            )}
            style={{ backgroundColor: a.value }}
          >
            {selected && <Check className="h-4 w-4 text-white" strokeWidth={3} aria-hidden />}
          </button>
        );
      })}
    </div>
  );
}
