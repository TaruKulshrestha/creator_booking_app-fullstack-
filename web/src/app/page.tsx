import Link from 'next/link';
import {
  BadgeIndianRupee,
  BellRing,
  CalendarCheck,
  CalendarClock,
  CheckCircle2,
  Link2,
  ListChecks,
  MonitorPlay,
  Sparkles,
  UserRound,
  Wallet,
} from 'lucide-react';
import { buttonVariants } from '@/components/ui';
import { SiteFooter, SiteHeader } from '@/components/landing/site-chrome';
import { HeroMock } from '@/components/landing/hero-mock';
import { Faq } from '@/components/landing/faq';

const STEPS = [
  {
    icon: UserRound,
    title: 'Create your page',
    text: 'Add a photo, a short bio and pick your link. It takes two minutes.',
  },
  {
    icon: CalendarClock,
    title: 'Set availability and pricing',
    text: 'Choose your weekly hours, call lengths and what each call costs.',
  },
  {
    icon: BadgeIndianRupee,
    title: 'Get booked and paid',
    text: 'Share your link. Accept the requests you like and show up to the call.',
  },
];

const FEATURES = [
  {
    icon: Link2,
    title: 'Booking page with your link',
    text: 'One clean page at slotly.app/you with your call types and open times.',
  },
  {
    icon: CalendarCheck,
    title: 'Weekly availability and days off',
    text: 'Multiple time ranges per day, copy hours across days, block dates when away.',
  },
  {
    icon: ListChecks,
    title: 'Accept or decline requests',
    text: 'Every booking starts as a request. Decline with a reason, or undo in a click.',
  },
  {
    icon: BellRing,
    title: 'Call reminders 10 minutes before',
    text: 'A heads-up card appears in your dashboard right before each call.',
  },
  {
    icon: MonitorPlay,
    title: 'Video lobby',
    text: 'See who you are meeting and why, then join a private video room.',
  },
  {
    icon: Wallet,
    title: 'Earnings overview',
    text: 'Track confirmed and completed calls and what you earned this month.',
  },
];

const PROOF = [
  'Fitness coaches',
  'Tech reviewers',
  'Career mentors',
  'Food creators',
  'Design consultants',
  'Podcasters',
];

export default function LandingPage() {
  return (
    <>
      <SiteHeader />
      <main>
        {/* Hero */}
        <section className="mx-auto grid max-w-6xl items-center gap-12 px-4 pb-16 pt-12 sm:px-6 md:pt-20 lg:grid-cols-2 lg:pb-24">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-600">
              <Sparkles className="h-3.5 w-3.5 text-accent" aria-hidden /> Free while in beta
            </span>
            <h1 className="mt-5 text-4xl leading-[1.1] text-slate-900 sm:text-5xl lg:text-6xl">
              Get paid for your time. Let brands come to you.
            </h1>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-slate-600">
              Share one link, set your hours and price, and accept paid calls from brands and fans.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link href="/login" className={buttonVariants({ size: 'lg' })}>
                Create your page, it&apos;s free
              </Link>
              <Link href="/demo" className={buttonVariants({ size: 'lg', variant: 'secondary' })}>
                See a demo page
              </Link>
            </div>
            <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-slate-500">
              {['No setup fees', '0% platform fee', 'Live in 2 minutes'].map((t) => (
                <li key={t} className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden /> {t}
                </li>
              ))}
            </ul>
          </div>
          <HeroMock />
        </section>

        {/* Social proof */}
        <section aria-label="Who uses Slotly" className="border-y border-slate-100 bg-slate-50/60">
          <div className="mx-auto max-w-6xl px-4 py-10 text-center sm:px-6">
            <p className="text-sm font-medium text-slate-500">Trusted by 2,000+ creators</p>
            <ul className="mt-5 flex flex-wrap justify-center gap-3">
              {PROOF.map((p) => (
                <li
                  key={p}
                  className="rounded-full border border-slate-200 bg-white px-4 py-1.5 text-sm font-medium text-slate-600"
                >
                  {p}
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* How it works */}
        <section id="how-it-works" className="scroll-mt-20 mx-auto max-w-6xl px-4 py-20 sm:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-3xl text-slate-900 sm:text-4xl">How it works</h2>
            <p className="mt-3 text-slate-600">
              From sign up to your first paid call in three steps.
            </p>
          </div>
          <ol className="mt-12 grid gap-6 md:grid-cols-3">
            {STEPS.map((s, i) => (
              <li key={s.title} className="rounded-xl border border-slate-200 p-6">
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-accent-soft">
                    <s.icon className="h-5 w-5 text-accent" aria-hidden />
                  </span>
                  <span className="text-sm font-semibold text-slate-500">Step {i + 1}</span>
                </div>
                <h3 className="mt-4 text-lg text-slate-900">{s.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{s.text}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* Features */}
        <section id="features" className="scroll-mt-20 bg-slate-50/60 py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="mx-auto max-w-2xl text-center">
              <h2 className="text-3xl text-slate-900 sm:text-4xl">
                Everything you need to sell your time
              </h2>
              <p className="mt-3 text-slate-600">
                Built for creators who would rather be creating than chasing emails.
              </p>
            </div>
            <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map((f) => (
                <div key={f.title} className="rounded-xl border border-slate-200 bg-white p-6">
                  <f.icon className="h-6 w-6 text-slate-900" aria-hidden />
                  <h3 className="mt-4 text-base text-slate-900">{f.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{f.text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Pricing */}
        <section id="pricing" className="scroll-mt-20 mx-auto max-w-6xl px-4 py-20 sm:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-3xl text-slate-900 sm:text-4xl">Simple pricing</h2>
            <p className="mt-3 text-slate-600">No tiers, no surprises.</p>
          </div>
          <div className="mx-auto mt-10 max-w-md rounded-2xl border border-slate-200 p-8 text-center">
            <p className="text-sm font-medium text-accent">Beta</p>
            <p className="mt-2 text-5xl font-semibold tracking-tight text-slate-900">₹0</p>
            <p className="mt-2 text-slate-600">Free while in beta, 0% platform fee</p>
            <ul className="mt-6 space-y-2 text-left text-sm text-slate-700">
              {[
                'Unlimited call types',
                'Unlimited bookings',
                'Reminders and video lobby',
                'Custom accent colour',
              ].map((t) => (
                <li key={t} className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden /> {t}
                </li>
              ))}
            </ul>
            <Link
              href="/login"
              className={buttonVariants({ size: 'lg', className: 'mt-8 w-full' })}
            >
              Create your page
            </Link>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="scroll-mt-20 mx-auto max-w-3xl px-4 pb-20 sm:px-6">
          <h2 className="mb-8 text-center text-3xl text-slate-900 sm:text-4xl">
            Questions, answered
          </h2>
          <Faq />
        </section>

        {/* Final CTA */}
        <section className="px-4 pb-20 sm:px-6">
          <div className="mx-auto max-w-6xl rounded-3xl bg-slate-900 px-6 py-14 text-center sm:px-12">
            <h2 className="text-3xl text-white sm:text-4xl">Start getting booked today</h2>
            <p className="mx-auto mt-3 max-w-lg text-slate-300">
              Set up your page in minutes and share it wherever your audience is.
            </p>
            <Link
              href="/login"
              className={buttonVariants({
                size: 'lg',
                variant: 'secondary',
                className: 'mt-8 border-white',
              })}
            >
              Get started for free
            </Link>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
