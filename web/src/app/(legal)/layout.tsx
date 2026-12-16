import { SiteFooter, SiteHeader } from '@/components/landing/site-chrome';

export default function LegalLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-2xl px-4 py-16 sm:px-6">
        <article className="space-y-4 text-slate-700 [&_h1]:text-3xl [&_h1]:text-slate-900 [&_h2]:pt-4 [&_h2]:text-lg [&_h2]:text-slate-900">
          {children}
        </article>
      </main>
      <SiteFooter />
    </>
  );
}
