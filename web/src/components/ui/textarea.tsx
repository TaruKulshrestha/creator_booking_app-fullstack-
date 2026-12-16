import { forwardRef } from 'react';
import { cn } from '@/lib/cn';
import { fieldBase } from './input';

export const Textarea = forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement> & { invalid?: boolean }
>(function Textarea({ className, invalid, rows = 4, ...props }, ref) {
  return (
    <textarea
      ref={ref}
      rows={rows}
      aria-invalid={invalid || undefined}
      className={cn(fieldBase, 'resize-y px-3 py-2 leading-relaxed', className)}
      {...props}
    />
  );
});
