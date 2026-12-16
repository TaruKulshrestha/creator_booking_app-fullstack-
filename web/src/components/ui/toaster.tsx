'use client';

import { Toaster as Sonner } from 'sonner';

export { toast } from 'sonner';

export function Toaster() {
  return (
    <Sonner
      position="bottom-center"
      closeButton
      toastOptions={{
        classNames: {
          toast: 'rounded-xl border border-slate-200 font-sans shadow-lg',
          title: 'text-sm font-medium',
          actionButton: '!bg-slate-900 !text-white',
        },
      }}
    />
  );
}
