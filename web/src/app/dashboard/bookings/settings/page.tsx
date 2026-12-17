import { Suspense } from 'react';
import type { Metadata } from 'next';
import { AvailabilitySettings } from './availability-settings';

export const metadata: Metadata = { title: 'Availability & pricing' };

export default function Page() {
  return (
    <Suspense>
      <AvailabilitySettings />
    </Suspense>
  );
}
