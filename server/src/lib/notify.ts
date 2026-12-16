import { env } from '../config/env';

/**
 * Outbound SMS and email. In demo mode (or with no provider configured) messages are logged;
 * real delivery uses the Twilio / Resend REST APIs when their keys are set.
 */
export async function sendSms(to: string, body: string) {
  if (!env.twilioEnabled) {
    console.log(`[sms:demo] to ${to}: ${body}`);
    return;
  }
  const sid = env.TWILIO_ACCOUNT_SID!;
  const auth = Buffer.from(`${sid}:${env.TWILIO_AUTH_TOKEN}`).toString('base64');
  const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${auth}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({ To: to, From: env.TWILIO_FROM!, Body: body }),
  });
  if (!res.ok) console.error(`[sms] Twilio error ${res.status}: ${await res.text()}`);
  if (env.DEMO_MODE) console.log(`[sms] to ${to}: ${body}`);
}

export async function sendEmail(to: string, subject: string, html: string, text: string) {
  if (!env.resendEnabled) {
    console.log(`[email:demo] to ${to} · ${subject}\n${text}`);
    return;
  }
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: env.EMAIL_FROM, to, subject, html, text }),
  });
  if (!res.ok) console.error(`[email] Resend error ${res.status}: ${await res.text()}`);
  if (env.DEMO_MODE) console.log(`[email] to ${to} · ${subject}\n${text}`);
}

/** Fire and forget: delivery problems are logged, never surfaced to the caller. */
export function deliver(p: Promise<unknown>) {
  p.catch((err) => console.error('[notify] delivery failed', err));
}
