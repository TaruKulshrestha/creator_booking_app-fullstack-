# Slotly

**Get paid for your time.** Slotly lets creators (influencers, coaches, consultants) sell paid 1:1 video or voice calls to brands and fans. A creator shares one link, sets weekly hours and prices, and accepts or declines booking requests from a dashboard. Guests pick a time in their own time zone and send a request; no account needed.

![Creator dashboard](docs/screenshots/dashboard.png)

<table>
  <tr>
    <td><img src="docs/screenshots/public-pick-time.png" alt="Public booking page: date strip and time slots"></td>
    <td><img src="docs/screenshots/bookings.png" alt="Bookings: pending requests with accept and decline"></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/availability.png" alt="Availability: weekly hours, time zone, minimum notice, unavailable days"></td>
    <td><img src="docs/screenshots/lobby.png" alt="Call lobby with countdown, guest note and camera check"></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/onboarding-preview.png" alt="Onboarding: live page preview and accent colour"></td>
    <td><img src="docs/screenshots/landing.png" alt="Landing page"></td>
  </tr>
</table>

More screenshots are in [`docs/screenshots`](docs/screenshots).

## Contents

- [Features](#features)
- [Tech stack](#tech-stack)
- [Architecture](#architecture)
- [Getting started](#getting-started)
- [Demo account and demo mode](#demo-account-and-demo-mode)
- [Environment variables](#environment-variables)
- [Scripts](#scripts)
- [Testing](#testing)
- [API](#api)
- [Data model](#data-model)
- [Security notes](#security-notes)
- [Deployment](#deployment)
- [Project structure](#project-structure)
- [Known limitations](#known-limitations)

## Features

**For creators**

- Sign in with email and password, or with a phone number and a one-time code. Forgot and reset password by email link.
- Two-step onboarding: profile (photo with crop, live username check with suggestions, bio, category), then a live preview of the public page with an accent colour.
- Dashboard home: pending requests, upcoming calls, earnings this month, total calls, with quick accept and join.
- Bookings: Requests, Upcoming and Past tabs. Accept (with clash detection), decline with a reason and a 10 second Undo, cancel, mark as completed, details drawer. **Cancel all calls** (everything upcoming, or one day) with one reason sent to every guest.
- Availability: weekly hours with several ranges per day, copy hours to other days (with "Select all days"), time zone, unavailable date ranges. Unsaved-changes bar and a "Save your changes?" prompt when leaving.
- Booking rules: minimum notice, booking window, buffers before and after calls, maximum calls per day, slot interval, approval (review every request or auto-accept), cancellation cutoff, and guest form rules (require company, require a note, note minimum length). Inline validation and a live summary such as "People can book 2 hours to 30 days ahead, with 10 min after each call, up to 5 calls a day." An **Auto-accept** switch sits in the page header.
- Pricing: call types with title, duration, price in INR, video or voice, active toggle.
- Call reminders on every dashboard page: a "starts in N min" popup with snooze, an "is waiting" banner once the call has started, a chime and optional desktop notifications.
- Call lobby: live countdown, guest details and note, optional camera and microphone check, Join (a private Jitsi Meet room) from 10 minutes before the start.
- Settings: profile, accent colour, change password, log out of all devices.

**For guests**

- Public page at `/<username>`, rendered on the server with SEO metadata and the creator's accent colour.
- Three steps: choose a call, pick a date and time (shown in the visitor's own time zone), enter details.
- Slots respect weekly hours, the slot interval, minimum notice, the booking window, unavailable days, existing bookings with their buffers, and the daily limit (full days show as "Full"). If two people pick the same slot at once, only the first request succeeds.
- With auto-accept on, a booking is confirmed straight away with a meeting link.
- A private **status page** (`/booking/<id>?token=…`, also emailed) shows a timeline: waiting for confirmation, confirmed with **Join call** from 10 minutes before, declined with the creator's reason and note, or cancelled. Guests can cancel there until the creator's cutoff; after it the page says "Too late to cancel, contact the creator".

## Tech stack

| Part              | Stack                                                                                                                                                  |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Web               | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4, TanStack Query, React Hook Form + Zod, lucide-react, sonner, react-easy-crop, date-fns |
| API               | Node.js, Express 5, TypeScript, Mongoose 9 (MongoDB), Zod, bcryptjs, jsonwebtoken, Multer, Luxon, helmet, cors, express-rate-limit                     |
| Tests             | Vitest, Supertest, mongodb-memory-server                                                                                                               |
| Calls             | Jitsi Meet links (free, no account)                                                                                                                    |
| Optional services | Twilio (SMS), Resend (email), Cloudinary (avatars). All off by default.                                                                                |

## Architecture

```mermaid
flowchart LR
    subgraph Browser
        Guest["Guest<br/>public page /username"]
        Creator["Creator<br/>dashboard"]
    end

    subgraph Web["web/ · Next.js :3000"]
        SSR["Server-rendered public page<br/>+ metadata"]
        SPA["Client app<br/>TanStack Query"]
        RW["Rewrites<br/>/api/* and /uploads/*"]
    end

    subgraph API["server/ · Express :4000"]
        Auth["/auth<br/>JWT + refresh cookie"]
        Routes["/me /availability /call-types<br/>/bookings /public"]
        Slots["Slot engine<br/>(Luxon, time zones)"]
        Notify["Notifier<br/>SMS / email"]
    end

    DB[("MongoDB")]
    Uploads[("server/uploads<br/>or Cloudinary")]
    Ext["Twilio · Resend<br/>(optional)"]
    Jitsi["Jitsi Meet"]

    Guest --> SSR
    Creator --> SPA
    SSR -- "fetch profile" --> Routes
    SPA --> RW --> Auth & Routes
    Routes --> Slots
    Auth & Routes --> DB
    Routes --> Uploads
    Notify -.-> Ext
    Routes --> Notify
    Creator -. "Join call" .-> Jitsi
```

**Why a proxy.** The browser only ever talks to the Next.js origin. Next.js rewrites `/api/*` and `/uploads/*` to Express, so the refresh cookie is first-party (`SameSite=Lax`) and there is no CORS in normal use.

**Auth flow.**

```mermaid
sequenceDiagram
    participant B as Browser
    participant A as API
    B->>A: POST /api/auth/login
    A-->>B: access token (15 min, kept in memory) + httpOnly refresh cookie (30 days, path /api/auth)
    B->>A: GET /api/bookings (Authorization: Bearer)
    A-->>B: 401 TOKEN_EXPIRED
    B->>A: POST /api/auth/refresh (cookie)
    Note over A: Refresh token stored as SHA-256 and rotated on every use
    A-->>B: new access token + new cookie
    B->>A: retry GET /api/bookings
```

Concurrent 401s share a single refresh request. On page load the app calls `/auth/refresh` to restore the session.

## Getting started

**Requirements:** Node.js 20.9 or newer, and MongoDB 7+ (local, Docker, or a free MongoDB Atlas cluster).

```bash
git clone https://github.com/TaruKulshrestha/creator_booking-app-fullstack-.git slotly
cd slotly
npm install

cp server/.env.example server/.env
cp web/.env.example web/.env.local
# In server/.env set MONGODB_URI and a long random JWT_ACCESS_SECRET:
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"

npm run seed   # demo creator with call types, hours and bookings
npm run dev    # web on http://localhost:3000, API on :4000
```

Local MongoDB with Docker: `docker run -d -p 27017:27017 --name slotly-mongo mongo:7`.

Using **MongoDB Atlas**: put the connection string in `MONGODB_URI` with the database name, for example `mongodb+srv://USER:PASSWORD@cluster0.xxxxx.mongodb.net/slotly?retryWrites=true&w=majority`. In Atlas, under **Network Access**, allow your current IP address. If the API logs `Could not connect to MongoDB`, the usual cause is that your IP changed.

The API keeps running without a database and retries every 5 seconds. `GET /api/health` reports `"db": "connected"` once it is up; until then other endpoints answer `503 DB_UNAVAILABLE`.

### Useful URLs

| URL                                          | What                                                                    |
| -------------------------------------------- | ----------------------------------------------------------------------- |
| http://localhost:3000                        | Landing page                                                            |
| http://localhost:3000/login                  | Log in or sign up                                                       |
| http://localhost:3000/dashboard              | Creator dashboard                                                       |
| http://localhost:3000/demo                   | Public booking page of the seeded creator                               |
| `http://localhost:3000/booking/<id>?token=…` | Guest status page (link shown after booking and printed in the API log) |
| http://localhost:3000/styleguide             | UI components                                                           |
| http://localhost:3000/api/health             | API health (through the proxy)                                          |

## Demo account and demo mode

After `npm run seed`:

|             |                   |
| ----------- | ----------------- |
| Email       | `demo@slotly.dev` |
| Password    | `Demo@1234`       |
| Public page | `/demo`           |

The seed creates Aanya Kapoor with three call types (₹500, ₹1,500, ₹3,000), weekday and Saturday hours, default booking rules with a limit of 5 calls a day, a few unavailable days, three pending requests, four upcoming calls (the first starts **8 minutes after seeding**, so the reminder popup and lobby can be tried at once) and four past calls. Running the seed again resets everything.

With `DEMO_MODE=true` (the default):

- One-time SMS codes are shown on screen and returned as `demoCode`, so phone sign-in works without Twilio.
- Password reset links are shown on screen and returned as `demoLink`, so reset works without an email provider.
- Emails (booking requests, confirmations, declines, cancellations, and the guest's status link) are printed in the API log.

Set `DEMO_MODE=false` in production and configure Twilio and Resend if you need real delivery.

## Environment variables

**`server/.env`**

| Variable                                                               | Required | Default                 | Description                                                       |
| ---------------------------------------------------------------------- | -------- | ----------------------- | ----------------------------------------------------------------- |
| `PORT`                                                                 | no       | `4000`                  | API port                                                          |
| `NODE_ENV`                                                             | no       | `development`           | `development`, `production` or `test`                             |
| `MONGODB_URI`                                                          | **yes**  |                         | MongoDB connection string, including the database name            |
| `CLIENT_URL`                                                           | no       | `http://localhost:3000` | Web app URL, used for CORS and links in emails                    |
| `JWT_ACCESS_SECRET`                                                    | **yes**  |                         | Long random string (32+ characters) used to sign access tokens    |
| `DEMO_MODE`                                                            | no       | `true`                  | Return OTP codes and reset links in responses (see above)         |
| `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM`               | no       |                         | Send real SMS codes. Paid service, optional                       |
| `RESEND_API_KEY`, `EMAIL_FROM`                                         | no       |                         | Send real emails. Optional                                        |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | no       |                         | Store avatars on Cloudinary instead of `server/uploads`. Optional |
| `MONGODB_URI_TEST`                                                     | no       |                         | Run tests against this database instead of an in-memory one       |

**`web/.env.local`**

| Variable              | Default                 | Description                                                                                               |
| --------------------- | ----------------------- | --------------------------------------------------------------------------------------------------------- |
| `API_URL`             | `http://localhost:4000` | Where Next.js forwards `/api/*` and `/uploads/*`, and where the public page is fetched from on the server |
| `NEXT_PUBLIC_APP_URL` | `http://localhost:3000` | Public URL of the web app, used for share links and metadata                                              |

## Scripts

Run from the repository root.

| Command          | What it does                                           |
| ---------------- | ------------------------------------------------------ |
| `npm run dev`    | API (`tsx watch`) and web (`next dev`) together        |
| `npm run seed`   | Reset the database and load demo data                  |
| `npm test`       | API test suite                                         |
| `npm run lint`   | ESLint and TypeScript checks for both apps             |
| `npm run build`  | Compile the API to `server/dist` and build the web app |
| `npm start`      | Run both production builds                             |
| `npm run format` | Prettier                                               |

## Testing

```bash
npm test
```

92 tests in 10 suites run against an in-memory MongoDB (downloaded on first run), so no database setup is needed. Set `MONGODB_URI_TEST` to use a real server instead.

| Suite            | Covers                                                                                                                                                                                                                 |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `health`         | Health check and the standard error shape                                                                                                                                                                              |
| `auth.email`     | Check email, register, login and per-email lockout, refresh rotation, logout and logout-all, forgot and reset password, change password                                                                                |
| `auth.otp`       | Phone validation, codes stored as hashes, 30 second cooldown, attempt limit, expiry, 5 per hour                                                                                                                        |
| `profile`        | Profile update, taken and reserved usernames with suggestions, avatar type and size checks, onboarding completion                                                                                                      |
| `availability`   | Defaults, saving and time zone sync, validation; call type CRUD and validation                                                                                                                                         |
| `bookings`       | Accept with Jitsi link, clash and expiry checks, decline and 10 second undo, cancel and complete rules, tabs, pagination, summary, next call, cancel all (ownership, only confirmed future calls, one day)             |
| `slots`          | Slot engine: stepping by duration or interval, minimum notice, booking window, buffers before and after, daily limit, disabled days and unavailable dates, busy times, several ranges per day, daylight saving changes |
| `booking-rules`  | Rule validation with per-field errors, call + buffers fit check, notice and window (`OUTSIDE_BOOKING_RULES`), buffers, daily limit and fully booked days, slot interval, auto-accept, guest form rules                 |
| `booking-status` | Status token stored only as a hash, no private fields, wrong or foreign tokens rejected, confirmed and declined views (decline hidden during undo), guest cancel before and after the cutoff                           |
| `public`         | Public profile and 404s, days and slots, booking creation and `SLOT_TAKEN`, simultaneous requests for one slot, invalid times and guest details, per-IP rate limit                                                     |

Before release the web app was also checked in Microsoft Edge (desktop 1440px and mobile 390px) with axe-core against WCAG 2 A and AA. All screens pass, with no horizontal overflow on mobile.

## API

All endpoints are under `/api`. Errors share one shape:

```json
{
  "error": {
    "code": "SLOT_TAKEN",
    "message": "That time was just booked, please pick another",
    "details": {}
  }
}
```

Validation errors are `400 VALIDATION_ERROR` with per-field messages in `details.fields`. 🔒 means a `Bearer` access token is required.

**Auth**

| Method | Path                          | Description                                                |
| ------ | ----------------------------- | ---------------------------------------------------------- |
| POST   | `/auth/check-email`           | Does an account exist for this email                       |
| POST   | `/auth/register`              | Create an account with email and password                  |
| POST   | `/auth/login`                 | Log in. 5 failed attempts per email per 15 minutes         |
| POST   | `/auth/otp/send`              | Send a 6 digit code to a phone (30 s cooldown, 5 per hour) |
| POST   | `/auth/otp/verify`            | Verify the code; signs in or creates the account           |
| POST   | `/auth/forgot-password`       | Email a reset link (always 200)                            |
| POST   | `/auth/reset-password/verify` | Check a reset token is valid                               |
| POST   | `/auth/reset-password`        | Set a new password; ends all sessions                      |
| POST   | `/auth/refresh`               | Rotate the refresh cookie and return a new access token    |
| POST   | `/auth/logout`                | Revoke this session                                        |
| POST   | `/auth/logout-all` 🔒         | Revoke every session                                       |
| POST   | `/auth/change-password` 🔒    | Change password; other sessions are revoked                |

**Profile**

| Method | Path                         | Description                                             |
| ------ | ---------------------------- | ------------------------------------------------------- |
| GET    | `/me` 🔒                     | Current user                                            |
| PATCH  | `/me/profile` 🔒             | Name, username, bio, category, accent colour, time zone |
| POST   | `/me/avatar` 🔒              | Upload a photo (JPEG, PNG or WebP, up to 5 MB)          |
| POST   | `/me/complete-onboarding` 🔒 | Mark onboarding done once the profile is complete       |
| GET    | `/usernames/:name/available` | Username check with suggestions (120 per minute per IP) |

**Availability and call types**

| Method | Path                 | Description                                                                                        |
| ------ | -------------------- | -------------------------------------------------------------------------------------------------- |
| GET    | `/availability` 🔒   | Weekly hours, time zone, booking rules, unavailable days                                           |
| PUT    | `/availability` 🔒   | Replace availability and rules; per-field errors in `details.fields` (e.g. `rules.bufferAfterMin`) |
| GET    | `/call-types` 🔒     | List call types                                                                                    |
| POST   | `/call-types` 🔒     | Create                                                                                             |
| PATCH  | `/call-types/:id` 🔒 | Update                                                                                             |
| DELETE | `/call-types/:id` 🔒 | Delete                                                                                             |

**Bookings (creator)**

| Method | Path                                                | Description                                                                                     |
| ------ | --------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| GET    | `/bookings?tab=requests\|upcoming\|past&cursor=` 🔒 | List a tab; Past is paged 20 at a time                                                          |
| GET    | `/bookings/summary` 🔒                              | Counts and earnings for the dashboard                                                           |
| GET    | `/bookings/next` 🔒                                 | Confirmed call starting within 15 minutes or in progress                                        |
| GET    | `/bookings/:id` 🔒                                  | One booking                                                                                     |
| POST   | `/bookings/:id/accept` 🔒                           | Confirm; `409 SLOT_CLASH` if it overlaps a confirmed call                                       |
| POST   | `/bookings/:id/decline` 🔒                          | Decline with a reason and optional note                                                         |
| POST   | `/bookings/:id/undo-decline` 🔒                     | Undo within 10 seconds                                                                          |
| POST   | `/bookings/:id/cancel` 🔒                           | Cancel a confirmed call with a reason                                                           |
| POST   | `/bookings/:id/complete` 🔒                         | Mark a finished call as completed                                                               |
| POST   | `/bookings/cancel-all` 🔒                           | `{ date?, reason }`: cancel your confirmed future calls (or one day's); returns `{ cancelled }` |

**Public (no auth)**

| Method | Path                                             | Description                                                                                                                                                  |
| ------ | ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| GET    | `/public/:username`                              | Creator profile, guest form rules and active call types                                                                                                      |
| GET    | `/public/:username/days?callTypeId&from&days&tz` | Which days have free slots, and which are fully booked                                                                                                       |
| GET    | `/public/:username/slots?callTypeId&date&tz`     | Free slots on one day                                                                                                                                        |
| POST   | `/public/:username/bookings`                     | Request a booking (5 per hour per IP); `409 SLOT_TAKEN` if taken, `400 OUTSIDE_BOOKING_RULES` outside notice, window or hours; returns the status token once |
| GET    | `/public/bookings/:id?token=`                    | Guest status page data, without private creator fields; `404 BOOKING_NOT_FOUND` for a wrong token                                                            |
| POST   | `/public/bookings/:id/cancel?token=`             | Guest cancel; `400 TOO_LATE_TO_CANCEL` after the cutoff                                                                                                      |

**Other:** `GET /health` reports API and database status. `GET /uploads/avatars/*` serves locally stored photos.

## Data model

```mermaid
erDiagram
    USER ||--o{ CALL_TYPE : offers
    USER ||--|| AVAILABILITY : has
    USER ||--o{ BOOKING : receives
    USER ||--o{ REFRESH_TOKEN : "signed in with"
    CALL_TYPE ||--o{ BOOKING : "booked as"

    USER {
        string email UK "optional, unique"
        string phone UK "optional, E.164"
        string passwordHash "bcrypt"
        string name
        string username UK "3-20 a-z 0-9 _"
        string bio
        string category
        string avatarUrl
        string timezone
        object theme "accent colour"
        bool onboarded
    }
    CALL_TYPE {
        string title
        int durationMin
        int priceInr
        string mode "video or voice"
        bool active
    }
    AVAILABILITY {
        string timezone
        array weekly "day, enabled, ranges"
        array unavailable "from, to, reason"
        object rules "notice, window, buffers, daily limit, interval, auto-accept, cutoff, guest form"
    }
    BOOKING {
        date startAt
        date endAt
        string status "requested confirmed declined cancelled completed"
        object guest "name, email, company, note"
        string meetingUrl
        string cancelledBy "creator or guest"
        string statusTokenHash "SHA-256, never returned"
        array history
    }
    REFRESH_TOKEN {
        string tokenHash "SHA-256"
        date expiresAt
        date revokedAt
    }
    OTP {
        string target "phone number"
        string purpose
        string codeHash
        int attempts
        date expiresAt "TTL index"
    }
```

Bookings snapshot the call type's title, duration, price and mode, so editing or deleting a call type never changes existing bookings. Times are stored in UTC; weekly hours are stored as `HH:MM` in the creator's time zone and converted with Luxon, so daylight saving changes are handled.

## Security notes

- Passwords hashed with bcrypt. OTP codes, reset tokens, refresh tokens and guest status tokens are stored only as hashes.
- The guest status page is `noindex` and `no-referrer`, and a wrong token gets the same 404 as a missing booking.
- Access tokens live in memory, never in `localStorage`. The refresh token is an `httpOnly`, `SameSite=Lax` cookie scoped to `/api/auth`, rotated on every refresh, and revoked on logout, password change and password reset.
- Rate limits: login lockout per email, OTP cooldown and hourly cap, per-IP limits on auth and public booking routes.
- Uploads are checked by their actual bytes (magic numbers), not the file name, and capped at 5 MB.
- `helmet` security headers, CORS limited to `CLIENT_URL`, request bodies validated with Zod.
- Every creator endpoint checks ownership; another creator's booking or call type returns 403.
- No secrets in the repository: `.env` files are gitignored, and only `.env.example` files are committed.

## Deployment

Any Node host works. One free-tier setup:

1. **Database:** MongoDB Atlas free cluster. Under Network Access allow your API host (or `0.0.0.0/0` with a strong password).
2. **API:** Render or Railway web service, root directory `server`.
   - Build: `npm install && npm run build`
   - Start: `npm start`
   - Env: `NODE_ENV=production`, `MONGODB_URI`, `JWT_ACCESS_SECRET`, `CLIENT_URL=https://<your-web-domain>`, `DEMO_MODE` as you prefer.
   - Free hosts usually have temporary disks, so set the Cloudinary variables for avatars to survive restarts.
3. **Web:** Vercel, root directory `web`.
   - Env: `API_URL=https://<your-api-host>`, `NEXT_PUBLIC_APP_URL=https://<your-web-domain>`.
4. Run the seed once against the production database if you want the demo account: `MONGODB_URI=... npm run seed`.

Because the web app proxies `/api`, the refresh cookie is set on the web domain and works without cross-site cookie settings. In production the cookie is also `Secure`.

## Project structure

```
.
├── server/                    Express API
│   ├── src/
│   │   ├── config/env.ts      Validated environment
│   │   ├── lib/               Errors, tokens, slots engine, notifications, storage
│   │   ├── middleware/        Auth and rate limits
│   │   ├── models/            Mongoose models
│   │   ├── routes/            auth, me, availability, callTypes, bookings, public
│   │   ├── app.ts             Express app factory
│   │   ├── index.ts           Server entry, DB connection with retry
│   │   └── seed.ts            Demo data
│   └── tests/                 Vitest + Supertest suites
├── web/                       Next.js app
│   └── src/
│       ├── app/               Routes: landing, auth, onboarding, dashboard, [username]
│       ├── components/        ui/ design system and feature components
│       ├── hooks/             Data queries and small helpers
│       └── lib/               API client, formatting, types
└── docs/screenshots/
```

## Known limitations

- No payments yet: prices are shown and earnings counted, but guests are not charged. A payment provider (Razorpay or Stripe) would be the next step.
- Messages, Analytics, Brands & Work, DM Automation, Scheduling Posts, Wallet and Learn & Earn are placeholders marked "Coming soon".
- Guests have no account and can't reschedule; they can cancel from their status link and book again.
- Reminders are in-app (dashboard open) and optional desktop notifications. No SMS or email reminders yet.
#   c r e a t o r _ b o o k i n g - a p p - f u l l s t a c k -  
 