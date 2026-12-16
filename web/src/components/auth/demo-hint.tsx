'use client';

import { FlaskConical } from 'lucide-react';

/** Yellow hint that surfaces demo-mode OTP codes and reset links, so reviewers can test without SMS or email. */
export function DemoHint({ children }: { children: React.ReactNode }) {
  return (
    <div
      role="note"
      className="mt-4 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm text-amber-900"
    >
      <FlaskConical className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
      <div className="min-w-0">
        <span className="font-semibold">Demo mode · </span>
        {children}
      </div>
    </div>
  );
}
