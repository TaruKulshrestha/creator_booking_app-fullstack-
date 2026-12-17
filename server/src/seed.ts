/**
 * Resets the database and creates the demo creator with call types, availability and bookings
 * relative to now. Run with: npm run seed
 */
import mongoose from 'mongoose';
import { DateTime } from 'luxon';
import { DEFAULT_RULES } from './lib/slots';
import { env } from './config/env';
import { User } from './models/User';
import { Otp } from './models/Otp';
import { RefreshToken } from './models/RefreshToken';
import { CallType } from './models/CallType';
import { Availability } from './models/Availability';
import { Booking } from './models/Booking';
import { hashPassword } from './lib/password';
import { meetingUrlFor } from './lib/meeting';

const TZ = 'Asia/Kolkata';

async function main() {
  console.log(`[seed] connecting to ${env.MONGODB_URI.replace(/\/\/[^@]*@/, '//***@')}`);
  await mongoose.connect(env.MONGODB_URI, { serverSelectionTimeoutMS: 15000 });

  const models = [
    User,
    Otp,
    RefreshToken,
    CallType,
    Availability,
    Booking,
  ] as unknown as mongoose.Model<unknown>[];
  for (const m of models) {
    await m.deleteMany({});
    await m.syncIndexes();
  }
  console.log('[seed] database reset');

  const creator = await User.create({
    email: 'demo@slotly.dev',
    passwordHash: await hashPassword('Demo@1234'),
    name: 'Aanya Kapoor',
    username: 'demo',
    bio: 'Fashion and lifestyle creator. I help brands tell honest stories and coach new creators on growth.',
    category: 'Content creator',
    theme: { accent: '#4f46e5' },
    timezone: TZ,
    onboarded: true,
  });

  const [quick, strategy, collab] = await CallType.create([
    {
      creatorId: creator._id,
      title: 'Quick chat',
      description: 'A short call to answer one focused question.',
      durationMin: 15,
      priceInr: 500,
      mode: 'video',
    },
    {
      creatorId: creator._id,
      title: '1:1 Strategy call',
      description: 'Content strategy, growth plan or a profile review, with clear next steps.',
      durationMin: 30,
      priceInr: 1500,
      mode: 'video',
    },
    {
      creatorId: creator._id,
      title: 'Brand collab discussion',
      description: 'For brands: talk through a campaign idea, deliverables and timelines.',
      durationMin: 45,
      priceInr: 3000,
      mode: 'voice',
    },
  ]);

  const today = DateTime.now().setZone(TZ).startOf('day');
  const ymd = (d: DateTime) => d.toFormat('yyyy-MM-dd');
  await Availability.create({
    creatorId: creator._id,
    timezone: TZ,
    rules: { ...DEFAULT_RULES, maxCallsPerDay: 5 },
    weekly: Array.from({ length: 7 }, (_, day) => ({
      day,
      enabled: day < 6,
      slots:
        day < 5
          ? [
              { start: '10:00', end: '13:00' },
              { start: '14:00', end: '18:00' },
            ]
          : day === 5
            ? [{ start: '11:00', end: '14:00' }]
            : [],
    })),
    unavailable: [
      {
        from: ymd(today.plus({ days: 10 })),
        to: ymd(today.plus({ days: 13 })),
        reason: 'Travelling',
      },
    ],
  });

  type CT = typeof quick;
  const at = (dayOffset: number, hhmm: string) => {
    const [h, m] = hhmm.split(':').map(Number);
    return today.plus({ days: dayOffset }).set({ hour: h, minute: m });
  };
  const guests = {
    kabir: { name: 'Kabir Singh', email: 'kabir@northwind.example', company: 'Northwind Apparel' },
    ananya: { name: 'Ananya Rao', email: 'ananya.rao@example.com', company: '' },
    meera: { name: 'Meera Iyer', email: 'meera@brightleaf.example', company: 'Brightleaf Foods' },
    rohan: { name: 'Rohan Mehta', email: 'rohan@pixelpeak.example', company: 'PixelPeak Studio' },
    priya: { name: 'Priya Nair', email: 'priya.nair@example.com', company: 'Nair Wellness' },
  };

  const make = (
    ct: CT,
    start: DateTime,
    guest: (typeof guests)[keyof typeof guests],
    note: string,
    status: 'requested' | 'confirmed' | 'declined' | 'cancelled' | 'completed',
    extra: Record<string, unknown> = {},
  ) => {
    const startAt = start.toJSDate();
    const createdAt = DateTime.min(
      start.minus({ days: 2 }),
      DateTime.now().minus({ hours: 3 }),
    ).toJSDate();
    const history =
      status === 'requested'
        ? []
        : status === 'completed'
          ? [
              { status: 'confirmed', at: createdAt, note: '' },
              {
                status: 'completed',
                at: start.plus({ minutes: ct.durationMin }).toJSDate(),
                note: '',
              },
            ]
          : [{ status, at: createdAt, note: (extra.historyNote as string) ?? '' }];
    delete extra.historyNote;
    const id = new mongoose.Types.ObjectId();
    return {
      _id: id,
      creatorId: creator._id,
      callTypeId: ct._id,
      title: ct.title,
      guest: { ...guest, note },
      startAt,
      endAt: start.plus({ minutes: ct.durationMin }).toJSDate(),
      durationMin: ct.durationMin,
      priceInr: ct.priceInr,
      mode: ct.mode,
      status,
      meetingUrl:
        status === 'confirmed' || status === 'completed' ? meetingUrlFor(id.toString()) : '',
      history,
      createdAt,
      ...extra,
    };
  };

  // A confirmed call starting in 8 minutes shows the reminder popup right away
  const soon = DateTime.now().setZone(TZ).plus({ minutes: 8 }).startOf('minute');

  const bookings = [
    // 3 requests
    make(
      collab,
      at(1, '11:00'),
      guests.priya,
      'We are launching a wellness range in January and would love to discuss a 3-post collaboration.',
      'requested',
    ),
    make(
      strategy,
      at(2, '15:00'),
      guests.rohan,
      'I want feedback on our studio Instagram and a plan to grow it over the next quarter.',
      'requested',
    ),
    make(
      quick,
      at(3, '10:30'),
      guests.ananya,
      'Quick question about pricing my first brand deal as a new creator.',
      'requested',
    ),
    // upcoming: one in 8 minutes + 3 more
    make(
      strategy,
      soon,
      guests.kabir,
      'Let us plan the content calendar for our winter campaign and agree on deliverables.',
      'confirmed',
    ),
    make(
      collab,
      at(1, '16:00'),
      guests.meera,
      'Discussing a recipe series sponsorship for February.',
      'confirmed',
    ),
    make(
      quick,
      at(2, '11:00'),
      guests.ananya,
      'Follow-up on the media kit you suggested last time.',
      'confirmed',
    ),
    make(
      strategy,
      at(4, '14:00'),
      guests.rohan,
      'Review of the first month of the growth plan.',
      'confirmed',
    ),
    // 4 past
    make(
      strategy,
      at(-1, '11:00'),
      guests.meera,
      'Brand voice review for our new product line launch.',
      'completed',
    ),
    make(
      quick,
      at(-3, '15:00'),
      guests.kabir,
      'Quick sync on campaign metrics from last month.',
      'completed',
    ),
    make(
      collab,
      at(-2, '12:00'),
      guests.rohan,
      'Exploring a long-term ambassador programme.',
      'declined',
      {
        declineReason: 'price_too_low',
        declineNote:
          'Thanks for reaching out! My rates for long-term programmes start higher, happy to share a deck.',
        declinedAt: at(-3, '09:00').toJSDate(),
        historyNote: 'Price is too low',
      },
    ),
    make(
      strategy,
      at(-4, '16:00'),
      guests.priya,
      'Content planning for the festive season.',
      'cancelled',
      {
        cancelReason: 'Had to travel unexpectedly, sorry! Please book another slot.',
        historyNote: 'Had to travel unexpectedly, sorry! Please book another slot.',
      },
    ),
  ];
  await Booking.insertMany(bookings, { timestamps: false } as never);

  console.log('[seed] created demo creator');
  console.log('       login:    demo@slotly.dev / Demo@1234');
  console.log('       page:     /demo');
  console.log(
    `       bookings: 3 requests, 4 upcoming (one at ${soon.toFormat('h:mm a')} IST), 4 past`,
  );
  await mongoose.disconnect();
}

main().catch(async (err) => {
  console.error('[seed] failed:', err.message);
  await mongoose.disconnect().catch(() => undefined);
  process.exit(1);
});
