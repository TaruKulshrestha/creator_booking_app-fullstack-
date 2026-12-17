import { notFound } from 'next/navigation';
import { COMING_SOON } from '@/components/dashboard/nav-config';
import { ComingSoon } from '@/components/dashboard/coming-soon';

export function generateStaticParams() {
  return Object.keys(COMING_SOON).map((section) => ({ section }));
}

export const dynamicParams = false;

export default async function SectionPage({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  const info = COMING_SOON[section];
  if (!info) notFound();
  return <ComingSoon title={info.title} text={info.text} />;
}
