'use client';

import { useId, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/cn';

const FAQS = [
  {
    q: 'Is Slotly really free?',
    a: 'Yes. While we are in beta there is no subscription and a 0% platform fee. You keep everything you charge.',
  },
  {
    q: 'Do guests need an account to book me?',
    a: 'No. Guests open your link, pick a call and a time, and leave their details. You get a request to accept or decline.',
  },
  {
    q: 'What happens when I decline a request?',
    a: 'You can pick a reason and add a short note. The guest is notified, and you can undo for a few seconds if you change your mind.',
  },
  {
    q: 'How do the calls happen?',
    a: 'When you accept, Slotly creates a private video room. You get a reminder 10 minutes before and join from your dashboard lobby.',
  },
  {
    q: 'Can I block days when I am travelling?',
    a: 'Yes. Add unavailable days from your availability settings and those dates disappear from your booking page.',
  },
];

export function Faq() {
  const [open, setOpen] = useState<number | null>(0);
  const id = useId();
  return (
    <div className="divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white">
      {FAQS.map((f, i) => {
        const isOpen = open === i;
        return (
          <div key={f.q}>
            <h3>
              <button
                type="button"
                id={`${id}-q${i}`}
                aria-expanded={isOpen}
                aria-controls={`${id}-a${i}`}
                onClick={() => setOpen(isOpen ? null : i)}
                className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-base font-medium text-slate-900 hover:bg-slate-50"
              >
                {f.q}
                <ChevronDown
                  className={cn(
                    'h-5 w-5 shrink-0 text-slate-400 transition-transform',
                    isOpen && 'rotate-180',
                  )}
                  aria-hidden
                />
              </button>
            </h3>
            <div
              id={`${id}-a${i}`}
              role="region"
              aria-labelledby={`${id}-q${i}`}
              hidden={!isOpen}
              className="px-5 pb-5 text-sm leading-relaxed text-slate-600"
            >
              {f.a}
            </div>
          </div>
        );
      })}
    </div>
  );
}
