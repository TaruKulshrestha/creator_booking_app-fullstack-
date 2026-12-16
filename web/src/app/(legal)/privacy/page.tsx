import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Privacy Policy' };

export default function PrivacyPage() {
  return (
    <>
      <h1>Privacy Policy</h1>
      <p className="text-sm text-slate-500">Last updated 16 December 2026</p>
      <p>
        Slotly stores only what it needs to run your booking page: your account details (email or
        phone number), your public profile, your availability and pricing, and the bookings guests
        make with you.
      </p>
      <h2>What guests share</h2>
      <p>
        When someone requests a call, we store their name, email, optional company and note, and
        show them to the creator they booked. We do not sell personal data.
      </p>
      <h2>Security</h2>
      <p>
        Passwords are hashed with bcrypt. One-time codes and reset links are stored hashed and
        expire quickly. Session cookies are httpOnly.
      </p>
      <h2>Your choices</h2>
      <p>You can edit your profile at any time and sign out of all devices from Settings.</p>
    </>
  );
}
