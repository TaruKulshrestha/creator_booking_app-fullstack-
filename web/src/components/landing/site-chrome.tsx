'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Menu, X } from 'lucide-react';
import { Logo, buttonVariants } from '@/components/ui';
import { useAuth } from '@/components/auth/auth-provider';
import { cn } from '@/lib/cn';

const NAV = [
  { href: '/#how-it-works', label: 'How it works' },
  { href: '/#features', label: 'Features' },
  { href: '/#pricing', label: 'Pricing' },
];

function AuthActions({ stacked, onNavigate }: { stacked?: boolean; onNavigate?: () => void }) {
  const { status } = useAuth();
  if (status === 'loading') return <div className={stacked ? 'h-24' : 'h-9 w-48'} aria-hidden />;
  if (status === 'authenticated') {
    return (
      <Link
        href="/dashboard"
        onClick={onNavigate}
        className={buttonVariants({
          size: stacked ? 'lg' : 'md',
          className: stacked ? 'w-full' : '',
        })}
      >
        Go to dashboard
      </Link>
    );
  }
  return (
    <div className={cn('flex gap-2', stacked && 'flex-col')}>
      <Link
        href="/login"
        onClick={onNavigate}
        className={buttonVariants({
          variant: stacked ? 'secondary' : 'ghost',
          size: stacked ? 'lg' : 'md',
        })}
      >
        Log in
      </Link>
      <Link
        href="/login"
        onClick={onNavigate}
        className={buttonVariants({ size: stacked ? 'lg' : 'md' })}
      >
        Get started
      </Link>
    </div>
  );
}

export function SiteHeader() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <header
      className={cn(
        'sticky top-0 z-40 transition-colors duration-200',
        scrolled || open
          ? 'border-b border-slate-200/80 bg-white/80 backdrop-blur-md'
          : 'border-b border-transparent',
      )}
    >
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link href="/" aria-label="Slotly home" className="rounded-lg">
          <Logo />
        </Link>
        <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
          {NAV.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              className="rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            >
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="hidden md:block">
          <AuthActions />
        </div>
        <button
          type="button"
          className="rounded-lg p-2 text-slate-700 hover:bg-slate-100 md:hidden"
          aria-label={open ? 'Close menu' : 'Open menu'}
          aria-expanded={open}
          aria-controls="mobile-menu"
          onClick={() => setOpen((o) => !o)}
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>
      {open && (
        <div
          id="mobile-menu"
          className="animate-fade-in border-t border-slate-100 px-4 pb-6 pt-2 md:hidden"
        >
          <nav aria-label="Mobile" className="flex flex-col">
            {NAV.map((n) => (
              <Link
                key={n.href}
                href={n.href}
                onClick={() => setOpen(false)}
                className="rounded-lg px-3 py-3 text-base font-medium text-slate-700 hover:bg-slate-50"
              >
                {n.label}
              </Link>
            ))}
          </nav>
          <div className="mt-4">
            <AuthActions stacked onNavigate={() => setOpen(false)} />
          </div>
        </div>
      )}
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t border-slate-200">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-10 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div>
          <Logo />
          <p className="mt-2 text-sm text-slate-500">
            Paid 1:1 calls for creators, coaches and consultants.
          </p>
        </div>
        <nav aria-label="Footer" className="flex gap-6 text-sm text-slate-600">
          <Link href="/privacy" className="hover:text-slate-900">
            Privacy
          </Link>
          <Link href="/terms" className="hover:text-slate-900">
            Terms
          </Link>
          <Link href="/contact" className="hover:text-slate-900">
            Contact
          </Link>
        </nav>
      </div>
      <div className="border-t border-slate-100 py-5 text-center text-xs text-slate-500">
        © 2026 Slotly
      </div>
    </footer>
  );
}
