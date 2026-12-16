import { forwardRef } from 'react';
import { cn } from '@/lib/cn';

export const Checkbox = forwardRef<
  HTMLInputElement,
  Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'> & { label?: React.ReactNode }
>(function Checkbox({ className, label, id, ...props }, ref) {
  const box = (
    <input
      ref={ref}
      id={id}
      type="checkbox"
      className={cn(
        'h-4 w-4 shrink-0 cursor-pointer rounded border-slate-300 accent-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed',
        className,
      )}
      {...props}
    />
  );
  if (!label) return box;
  return (
    <label
      htmlFor={id}
      className="inline-flex cursor-pointer items-center gap-2 text-sm text-slate-700"
    >
      {box}
      {label}
    </label>
  );
});
