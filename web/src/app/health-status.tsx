'use client';

import { useQuery } from '@tanstack/react-query';
import { Badge } from '@/components/ui';

type Health = { status: string; db: string; demoMode: boolean };

export function HealthStatus() {
  const { data, isLoading, isError } = useQuery({
    queryKey: ['health'],
    queryFn: async (): Promise<Health> => {
      const res = await fetch('/api/health');
      // 503 still carries a JSON body describing the degraded state
      return res.json();
    },
    retry: false,
  });

  if (isLoading) return <Badge>Checking API…</Badge>;
  if (isError || !data) return <Badge tone="danger">API unreachable</Badge>;
  return (
    <div className="flex flex-wrap justify-center gap-2">
      <Badge tone={data.status === 'ok' ? 'success' : 'warning'}>API: {data.status}</Badge>
      <Badge tone={data.db === 'connected' ? 'success' : 'danger'}>MongoDB: {data.db}</Badge>
      {data.demoMode && <Badge tone="warning">Demo mode</Badge>}
    </div>
  );
}
