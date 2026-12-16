# Slotly

Creators (influencers, coaches, consultants) sell paid 1:1 video or voice calls to brands and fans.
Share one link, set your hours and price, and accept booking requests from a dashboard.

> Work in progress. Full documentation lands in the final phase.

## Structure

```
slotly/
  web/      Next.js (App Router) + Tailwind + TanStack Query
  server/   Express + MongoDB (Mongoose) REST API
```

## Quick start

Requirements: Node 20+, MongoDB 7 running locally (or `docker run -p 27017:27017 mongo:7`).

```bash
npm install
cp server/.env.example server/.env      # set JWT_ACCESS_SECRET
cp web/.env.example web/.env.local
npm run dev                             # web on :3000, API on :4000
```

- App: http://localhost:3000 (design system at `/styleguide`)
- API health: http://localhost:3000/api/health (proxied to Express)

## Scripts (root)

| Script          | What it does                                      |
| --------------- | ------------------------------------------------- |
| `npm run dev`   | Runs web and API together                         |
| `npm test`      | API tests (Vitest + Supertest, in-memory MongoDB) |
| `npm run build` | Builds both apps                                  |
| `npm run lint`  | ESLint + type checks for both apps                |
| `npm run seed`  | Resets the DB with demo data                      |
