# ASTRA ARENA

ASTRA ARENA is a role-based inter-college sports and esports tournament management platform built with Next.js, Prisma, SQLite for local development, and Tailwind CSS.

## Features

- Public championship site with events, schedules, live scores, results, brackets, leaderboards, and winners
- Role-based admin dashboard for Super Admins, Organizers, Coordinators, and Scorekeepers
- Event, student, team, registration, venue, fixture, and match management
- Conflict-aware scheduling and fixture generation
- Live score updates with SSE and polling fallback
- CSV/XLSX imports and report exports
- Audit logs, notifications, and server-side authorization

## Requirements

- Node.js 20+
- npm

## Local setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Create the local environment file:

   ```bash
   copy .env.example .env
   ```

   On macOS/Linux, use `cp .env.example .env`.

3. Set a private `AUTH_SECRET` and a secure `SEED_PASSWORD` in `.env`.

4. Create the local database and seed development data:

   ```bash
   npm run db:push
   npm run db:seed
   ```

5. Start the development server:

   ```bash
   npm run dev
   ```

Open [http://localhost:3000](http://localhost:3000).

## Seed accounts

The seed creates four staff accounts using the password stored in `SEED_PASSWORD`:

- `admin@astra.arena` — Super Admin
- `organizer@astra.arena` — Organizer
- `coordinator@astra.arena` — Coordinator
- `scorekeeper@astra.arena` — Scorekeeper

Do not use the development seed password in production. Change staff passwords after the first deployment.

## Production notes

- Do not commit `.env`, database files, or deployment secrets.
- Use a managed PostgreSQL database for production instead of the local SQLite file.
- Set `DATABASE_URL`, `AUTH_SECRET`, and `SEED_PASSWORD` in the hosting provider's secret environment configuration.
- Run Prisma migrations with `npx prisma migrate deploy` when using a migration-based production workflow.
- The current real-time event bus is process-local. For multi-instance deployments, add a shared pub/sub or realtime provider.

## Verification

```bash
npx tsc --noEmit
npm run lint
npm run build
```
