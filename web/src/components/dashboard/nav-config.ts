import {
  BarChart3,
  Bot,
  Briefcase,
  CalendarDays,
  CalendarClock,
  GraduationCap,
  Home,
  MessageSquare,
  Wallet,
  type LucideIcon,
} from 'lucide-react';

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  badge?: 'pending';
}

export const NAV_GROUPS: { label: string; items: NavItem[] }[] = [
  {
    label: 'Main',
    items: [
      { href: '/dashboard', label: 'Home', icon: Home },
      { href: '/dashboard/bookings', label: 'Bookings', icon: CalendarDays, badge: 'pending' },
      { href: '/dashboard/messages', label: 'Messages', icon: MessageSquare },
      { href: '/dashboard/analytics', label: 'Analytics', icon: BarChart3 },
    ],
  },
  {
    label: 'Grow',
    items: [
      { href: '/dashboard/brands', label: 'Brands & Work', icon: Briefcase },
      { href: '/dashboard/dm-automation', label: 'DM Automation', icon: Bot },
      { href: '/dashboard/scheduling', label: 'Scheduling Posts', icon: CalendarClock },
    ],
  },
  {
    label: 'More',
    items: [
      { href: '/dashboard/wallet', label: 'Wallet & Earnings', icon: Wallet },
      { href: '/dashboard/learn', label: 'Learn & Earn', icon: GraduationCap },
    ],
  },
];

/** Sidebar sections that show the "Coming soon" page */
export const COMING_SOON: Record<string, { title: string; text: string }> = {
  messages: {
    title: 'Messages',
    text: 'Chat with brands and fans before and after your calls, all in one inbox.',
  },
  analytics: {
    title: 'Analytics',
    text: 'See page views, conversion from visit to booking, and your busiest days.',
  },
  brands: {
    title: 'Brands & Work',
    text: 'Find brands looking for creators like you and manage collaborations.',
  },
  'dm-automation': {
    title: 'DM Automation',
    text: 'Auto-reply to DMs with your booking link so no opportunity slips by.',
  },
  scheduling: {
    title: 'Scheduling Posts',
    text: 'Plan and schedule your posts next to your calls on one calendar.',
  },
  wallet: {
    title: 'Wallet & Earnings',
    text: 'Get paid out to your bank and download statements for every call.',
  },
  learn: {
    title: 'Learn & Earn',
    text: 'Short lessons on pricing, pitching and growing a creator business.',
  },
};
