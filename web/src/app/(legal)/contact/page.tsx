import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Contact' };

export default function ContactPage() {
  return (
    <>
      <h1>Contact us</h1>
      <p>
        Questions, feedback or a problem with a booking? Write to us and a real person will get back
        to you within two working days.
      </p>
      <p>
        <a className="font-medium text-accent underline" href="mailto:support@example.com">
          support@example.com
        </a>
      </p>
    </>
  );
}
