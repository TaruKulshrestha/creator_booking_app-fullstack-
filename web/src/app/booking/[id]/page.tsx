import type { Metadata } from 'next';
import { BookingStatus } from './booking-status';

export const metadata: Metadata = {
  title: 'Your booking',
  // Private link: keep it out of search engines and don't leak the token to other sites
  robots: { index: false, follow: false },
  referrer: 'no-referrer',
};

export default async function BookingStatusPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ token?: string | string[] }>;
}) {
  const { id } = await params;
  const { token } = await searchParams;
  return <BookingStatus id={id} token={typeof token === 'string' ? token : ''} />;
}
