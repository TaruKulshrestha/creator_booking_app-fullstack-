import { AlertCircle } from 'lucide-react';
import { cn } from '@/lib/cn';

export function FieldError({
  id,
  children,
  className,
}: {
  id?: string;
  children?: React.ReactNode;
  className?: string;
}) {
  if (!children) return null;
  return (
    <p
      id={id}
      role="alert"
      className={cn('mt-1.5 flex items-start gap-1.5 text-sm text-red-600', className)}
    >
      <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
      <span>{children}</span>
    </p>
  );
}

export function FieldHint({
  children,
  className,
}: {
  children?: React.ReactNode;
  className?: string;
}) {
  if (!children) return null;
  return <p className={cn('mt-1.5 text-sm text-slate-500', className)}>{children}</p>;
}
