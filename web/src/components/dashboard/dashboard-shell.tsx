'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Menu } from 'lucide-react';
import { Avatar, Drawer, Logo } from '@/components/ui';
import { useUser } from '@/components/auth/auth-provider';
import { NavGuardProvider } from './nav-guard';
import { Sidebar } from './sidebar';
import { CallNotifier } from '@/components/calls/call-notifier';

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const user = useUser();
  const [open, setOpen] = useState(false);

  return (
    <NavGuardProvider>
      <div className="min-h-dvh bg-slate-50/50">
        {/* Desktop sidebar */}
        <aside className="fixed inset-y-0 left-0 hidden w-[260px] border-r border-slate-200 bg-white lg:block">
          <Sidebar />
        </aside>

        {/* Mobile top bar */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-slate-200 bg-white/90 px-3 backdrop-blur lg:hidden">
          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-label="Open menu"
            aria-expanded={open}
            className="rounded-lg p-2 text-slate-700 hover:bg-slate-100"
          >
            <Menu className="h-5 w-5" />
          </button>
          <Link href="/dashboard" aria-label="Slotly dashboard home" className="rounded-lg">
            <Logo />
          </Link>
          <Avatar src={user.avatarUrl} name={user.name} size="sm" />
        </header>

        <Drawer
          open={open}
          onClose={() => setOpen(false)}
          title="Menu"
          side="left"
          hideHeader
          className="max-w-[280px]"
        >
          <Sidebar onNavigate={() => setOpen(false)} />
        </Drawer>

        <div className="lg:pl-[260px]">
          <CallNotifier />
          <main id="main" className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
            {children}
          </main>
        </div>
      </div>
    </NavGuardProvider>
  );
}
