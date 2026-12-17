export interface User {
  id: string;
  email: string | null;
  phone: string | null;
  name: string;
  username: string | null;
  bio: string;
  category: string;
  avatarUrl: string | null;
  theme: { accent: string };
  timezone: string;
  onboarded: boolean;
  hasPassword: boolean;
  createdAt: string;
}

export interface Session {
  accessToken: string;
  user: User;
}

export type CallMode = 'video' | 'voice';

export interface CallType {
  id: string;
  title: string;
  description: string;
  durationMin: number;
  priceInr: number;
  mode: CallMode;
  active: boolean;
  createdAt: string;
}

export interface TimeRange {
  start: string;
  end: string;
}

export interface DayHours {
  /** 0 = Monday … 6 = Sunday */
  day: number;
  enabled: boolean;
  slots: TimeRange[];
}

export interface UnavailableRange {
  id?: string;
  from: string;
  to: string;
  reason: string;
}

export interface BookingRules {
  minNoticeHours: number;
  bookingWindowDays: number;
  bufferBeforeMin: number;
  bufferAfterMin: number;
  /** null = no limit */
  maxCallsPerDay: number | null;
  /** null = same as call duration */
  slotIntervalMin: number | null;
  autoAccept: boolean;
  cancelCutoffHours: number;
  requireCompany: boolean;
  requireNote: boolean;
  noteMinLength: number;
}

export interface Availability {
  timezone: string;
  rules: BookingRules;
  weekly: DayHours[];
  unavailable: UnavailableRange[];
}

export type BookingStatus = 'requested' | 'confirmed' | 'declined' | 'cancelled' | 'completed';
export type DisplayStatus = BookingStatus | 'expired' | 'ended';
export type DeclineReason = 'not_available' | 'not_a_fit' | 'price_too_low' | 'other';

export interface Booking {
  id: string;
  callTypeId: string | null;
  title: string;
  guest: { name: string; email: string; company: string; note: string };
  startAt: string;
  endAt: string;
  durationMin: number;
  priceInr: number;
  mode: CallMode;
  status: BookingStatus;
  displayStatus: DisplayStatus;
  declineReason: DeclineReason | null;
  declineNote: string;
  cancelReason: string;
  cancelledBy: 'creator' | 'guest' | null;
  meetingUrl: string | null;
  history: { status: string; at: string; note: string }[];
  createdAt: string;
}

export type BookingTab = 'requests' | 'upcoming' | 'past';

export interface BookingPage {
  items: Booking[];
  page: number;
  hasMore: boolean;
}

export interface BookingSummary {
  pending: number;
  upcoming: number;
  upcomingWeek: number;
  totalCalls: number;
  earningsThisMonth: number;
  callTypes: number;
}
