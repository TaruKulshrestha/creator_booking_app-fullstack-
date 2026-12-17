import { cache } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Avatar } from '@/components/ui';
import { BookingFlow } from '@/components/public/booking-flow';
import { ShareButton } from '@/components/public/share-button';
import { DEFAULT_BOOKING_FORM, fetchPublicProfile } from '@/lib/public-api';
import { LogoMark } from '@/components/ui/logo';
import Link from 'next/link';

const load = cache(fetchPublicProfile);

type Props = { params: Promise<{ username: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { username } = await params;
  const profile = await load(username);
  if (!profile) return { title: 'Page not found' };
  const { creator } = profile;
  const description = creator.bio || `Book a paid 1:1 call with ${creator.name} on Slotly.`;
  return {
    title: `${creator.name} · Book a call`,
    description,
    openGraph: {
      title: `Book a call with ${creator.name}`,
      description,
      images: creator.avatarUrl ? [creator.avatarUrl] : [],
    },
    alternates: { canonical: `/${creator.username}` },
  };
}

export default async function CreatorPage({ params }: Props) {
  const { username } = await params;
  const profile = await load(username);
  if (!profile) notFound();
  const { creator, callTypes } = profile;
  const accent = creator.theme.accent;

  return (
    <div
      className="min-h-dvh bg-slate-50"
      style={
        {
          '--color-accent': accent,
          '--color-accent-hover': `color-mix(in srgb, ${accent} 85%, black)`,
          '--color-accent-soft': `color-mix(in srgb, ${accent} 10%, white)`,
        } as React.CSSProperties
      }
    >
      <header>
        <div className="h-32 sm:h-40" style={{ backgroundColor: accent }} />
        <div className="mx-auto max-w-4xl px-4 sm:px-6">
          <div className="-mt-12 flex flex-col gap-4 sm:-mt-14 sm:flex-row sm:items-end sm:justify-between">
            <Avatar
              src={creator.avatarUrl}
              name={creator.name}
              size="2xl"
              className="ring-4 ring-white"
            />
            <div className="sm:pb-2">
              <ShareButton name={creator.name} />
            </div>
          </div>
          <h1 className="mt-4 text-2xl text-slate-900 sm:text-3xl">{creator.name}</h1>
          {creator.category && (
            <p className="mt-0.5 font-medium text-slate-500">{creator.category}</p>
          )}
          {creator.bio && (
            <p className="mt-3 max-w-2xl leading-relaxed text-slate-700">{creator.bio}</p>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 pb-16 pt-8 sm:px-6">
        <BookingFlow
          creator={creator}
          callTypes={callTypes}
          bookingForm={profile.bookingForm ?? DEFAULT_BOOKING_FORM}
        />
      </main>

      <footer className="pb-10 text-center">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-600"
        >
          <LogoMark className="h-4 w-4" /> Powered by Slotly
        </Link>
      </footer>
    </div>
  );
}
