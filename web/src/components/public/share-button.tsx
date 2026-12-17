'use client';

import { Share2 } from 'lucide-react';
import { Button, toast } from '@/components/ui';
import { copyText } from '@/components/profile/copy-button';

export function ShareButton({ name }: { name: string }) {
  const share = async () => {
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title: `Book a call with ${name}`, url });
        return;
      } catch (err) {
        if ((err as Error).name === 'AbortError') return;
      }
    }
    if (await copyText(url)) toast.success('Link copied');
  };
  return (
    <Button variant="secondary" onClick={share}>
      <Share2 className="h-4 w-4" aria-hidden /> Share
    </Button>
  );
}
