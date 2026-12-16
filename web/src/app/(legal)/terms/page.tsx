import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Terms of Service' };

export default function TermsPage() {
  return (
    <>
      <h1>Terms of Service</h1>
      <p className="text-sm text-slate-500">Last updated 16 December 2026</p>
      <p>
        Slotly is in beta. By creating an account you agree to use it lawfully, to keep your login
        details safe, and to honour the calls you accept.
      </p>
      <h2>Bookings</h2>
      <p>
        Guests send requests; creators decide whether to accept. Creators are responsible for the
        content of their calls and for any taxes on their earnings.
      </p>
      <h2>Fees</h2>
      <p>Slotly charges no platform fee while in beta.</p>
      <h2>Changes</h2>
      <p>We may update these terms as the product evolves and will note the date above.</p>
    </>
  );
}
