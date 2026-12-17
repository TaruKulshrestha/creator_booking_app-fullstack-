import crypto from 'node:crypto';

export const meetingUrlFor = (bookingId: string) =>
  `https://meet.jit.si/slotly-${bookingId}-${crypto.randomBytes(4).toString('hex')}`;
