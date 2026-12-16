import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { Logo } from '@/components/ui';
import { cn } from '@/lib/cn';

export function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-dvh flex-col items-center bg-slate-50 px-4 py-10 sm:justify-center">
      <Link href="/" aria-label="Slotly home" className="mb-8 rounded-lg">
        <Logo />
      </Link>
      <div className="w-full max-w-md">{children}</div>
    </main>
  );
}

export function AuthCard({
  title,
  subtitle,
  onBack,
  children,
  className,
  stepKey,
}: {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  onBack?: () => void;
  children: React.ReactNode;
  className?: string;
  /** Changing this re-runs the step transition */
  stepKey?: string;
}) {
  return (
    <div
      className={cn(
        'overflow-hidden rounded-2xl border border-slate-200 bg-white p-6 sm:p-8',
        className,
      )}
    >
      <div key={stepKey} className="animate-step-in">
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            aria-label="Back"
            className="-ml-2 mb-4 inline-flex items-center gap-1 rounded-lg p-2 text-sm text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
        )}
        <h1 className="text-2xl text-slate-900">{title}</h1>
        {subtitle && <p className="mt-1.5 text-sm text-slate-500">{subtitle}</p>}
        <div className="mt-6">{children}</div>
      </div>
    </div>
  );
}

/** Read-only identifier with an Edit link, shown on later steps */
export function IdentityRow({ value, onEdit }: { value: string; onEdit: () => void }) {
  return (
    <div className="mb-4 flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm">
      <span className="truncate font-medium text-slate-800">{value}</span>
      <button
        type="button"
        onClick={onEdit}
        className="ml-3 shrink-0 font-medium text-accent hover:underline"
      >
        Edit
      </button>
    </div>
  );
}
