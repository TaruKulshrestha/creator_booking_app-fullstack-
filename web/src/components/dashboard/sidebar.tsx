'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ExternalLink, LogOut, MoreVertical, Settings, UserRound } from 'lucide-react';
import { Avatar, DropdownMenu, Logo } from '@/components/ui';
import { useAuth, useUser } from '@/components/auth/auth-provider';
import { CopyButton } from '@/components/profile/copy-button';
import { useSummary } from '@/hooks/queries';
import { DISPLAY_HOST, publicPageUrl } from '@/lib/constants';
import { formatPhone } from '@/lib/format';
import { cn } from '@/lib/cn';
import { NAV_GROUPS } from './nav-config';
import { useNavGuard } from './nav-guard';

function isActive(pathname: string, href: string) {
  if (href === '/dashboard') return pathname === '/dashboard';
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const user = useUser();
  const { signOut } = useAuth();
  const pathname = usePathname();
  const { intercept, navigate } = useNavGuard();
  const { data: summary } = useSummary();

  const onLinkClick = (e: React.MouseEvent, href: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey) return;
    if (intercept(href)) {
      e.preventDefault();
      return;
    }
    onNavigate?.();
  };

  return (
    <div className="flex h-full flex-col">
      <div className="px-5 pt-5">
        <Link
          href="/dashboard"
          onClick={(e) => onLinkClick(e, '/dashboard')}
          className="inline-block rounded-lg"
          aria-label="Slotly dashboard home"
        >
          <Logo />
        </Link>
      </div>

      {/* Your page pill */}
      <div className="mx-3 mt-5 flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-2">
        <Avatar src={user.avatarUrl} name={user.name} size="sm" />
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
            Your page
          </p>
          <p className="truncate text-sm font-medium text-slate-800">
            {DISPLAY_HOST}/{user.username}
          </p>
        </div>
        <CopyButton
          text={publicPageUrl(user.username ?? '')}
          iconOnly
          label="Copy page link"
          variant="ghost"
          className="h-8 w-8"
        />
        <a
          href={`/${user.username}`}
          target="_blank"
          rel="noreferrer"
          aria-label="Open my page in a new tab"
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100"
        >
          <ExternalLink className="h-4 w-4" />
        </a>
      </div>

      <nav aria-label="Dashboard" className="mt-4 flex-1 space-y-5 overflow-y-auto px-3 pb-4">
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            <p className="px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              {group.label}
            </p>
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const active = isActive(pathname, item.href);
                const count = item.badge === 'pending' ? (summary?.pending ?? 0) : 0;
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={(e) => onLinkClick(e, item.href)}
                      aria-current={active ? 'page' : undefined}
                      className={cn(
                        'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                        active
                          ? 'bg-slate-900 text-white'
                          : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
                      )}
                    >
                      <item.icon className="h-4 w-4 shrink-0" aria-hidden />
                      <span className="flex-1">{item.label}</span>
                      {count > 0 && (
                        <span
                          className={cn(
                            'rounded-full px-1.5 py-0.5 text-xs font-semibold tabular-nums',
                            active ? 'bg-white text-slate-900' : 'bg-accent text-white',
                          )}
                          aria-label={`${count} pending requests`}
                        >
                          {count}
                        </span>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {/* User card */}
      <div className="border-t border-slate-200 p-3">
        <div className="flex items-center gap-3 rounded-xl px-2 py-2">
          <Avatar src={user.avatarUrl} name={user.name} size="md" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-slate-900">{user.name}</p>
            <p className="truncate text-xs text-slate-500">
              {user.email ?? (user.phone ? formatPhone(user.phone) : '')}
            </p>
          </div>
          <DropdownMenu
            label="Account menu"
            side="top"
            trigger={
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100">
                <MoreVertical className="h-4 w-4" />
              </span>
            }
            items={[
              {
                label: 'Settings',
                icon: Settings,
                onSelect: () => {
                  onNavigate?.();
                  navigate('/dashboard/settings');
                },
              },
              {
                label: 'View my page',
                icon: UserRound,
                onSelect: () => window.open(`/${user.username}`, '_blank', 'noopener'),
              },
              'separator',
              { label: 'Log out', icon: LogOut, danger: true, onSelect: () => void signOut() },
            ]}
          />
        </div>
      </div>
    </div>
  );
}
