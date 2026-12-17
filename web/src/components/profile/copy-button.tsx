'use client';

import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { Button, toast, type ButtonProps } from '@/components/ui';

export async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Fallback for non-secure contexts
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  }
}

export function CopyButton({
  text,
  label = 'Copy',
  toastMessage = 'Link copied',
  iconOnly,
  ...props
}: { text: string; label?: string; toastMessage?: string; iconOnly?: boolean } & Omit<
  ButtonProps,
  'onClick'
>) {
  const [copied, setCopied] = useState(false);
  return (
    <Button
      variant="secondary"
      size={iconOnly ? 'icon' : 'md'}
      aria-label={iconOnly ? label : undefined}
      {...props}
      onClick={async () => {
        if (await copyText(text)) {
          setCopied(true);
          toast.success(toastMessage);
          setTimeout(() => setCopied(false), 1500);
        } else {
          toast.error('Could not copy. Select the link and copy it manually.');
        }
      }}
    >
      {copied ? (
        <Check className="h-4 w-4 text-emerald-600" aria-hidden />
      ) : (
        <Copy className="h-4 w-4" aria-hidden />
      )}
      {!iconOnly && (copied ? 'Copied' : label)}
    </Button>
  );
}
