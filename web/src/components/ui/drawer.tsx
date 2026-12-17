'use client';

import { useEffect, useId } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { cn } from '@/lib/cn';
import { useFocusTrap } from '@/hooks/use-focus-trap';
import { useIsClient } from './modal';

/** Slide-in panel (side sheet). Esc and backdrop click close it; focus is trapped inside. */
export function Drawer({
  open,
  onClose,
  title,
  side = 'right',
  children,
  footer,
  className,
  hideHeader,
}: {
  open: boolean;
  onClose: () => void;
  title: React.ReactNode;
  side?: 'left' | 'right';
  children: React.ReactNode;
  footer?: React.ReactNode;
  className?: string;
  /** Visually hide the title bar (title stays available to screen readers) */
  hideHeader?: boolean;
}) {
  const isClient = useIsClient();
  const titleId = useId();
  const ref = useFocusTrap<HTMLDivElement>(open);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    const { overflow } = document.body.style;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
    };
  }, [open, onClose]);

  if (!open || !isClient) return null;

  return createPortal(
    <div className="fixed inset-0 z-50">
      <div
        className="absolute inset-0 animate-fade-in bg-slate-900/40"
        aria-hidden
        onMouseDown={onClose}
      />
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={cn(
          'absolute inset-y-0 flex w-full max-w-md flex-col bg-white shadow-xl outline-none',
          side === 'right'
            ? 'right-0 animate-[drawer-in-right_0.22s_ease-out]'
            : 'left-0 animate-[drawer-in-left_0.22s_ease-out]',
          className,
        )}
      >
        <div
          className={cn(
            'flex items-center justify-between border-b border-slate-100 px-5 py-4',
            hideHeader && 'sr-only',
          )}
        >
          <h2 id={titleId} className="text-base text-slate-900">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="-mr-1.5 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto">{children}</div>
        {footer && <div className="border-t border-slate-100 px-5 py-4">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}
