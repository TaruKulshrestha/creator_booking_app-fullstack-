'use client';

import { useCallback, useEffect, useState } from 'react';

/** Seconds remaining until a deadline; `start(n)` restarts it. */
export function useCountdown(initialSeconds = 0) {
  const [until, setUntil] = useState(() =>
    initialSeconds > 0 ? Date.now() + initialSeconds * 1000 : 0,
  );
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (until <= now) return;
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, [until, now]);

  const start = useCallback((seconds: number) => {
    const n = Date.now();
    setNow(n);
    setUntil(n + seconds * 1000);
  }, []);

  return { seconds: Math.max(0, Math.ceil((until - now) / 1000)), start };
}
