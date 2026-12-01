# SportMatch

Find other players to play sports with, based on sport, skill level, location, and availability. Built with Next.js, TypeScript, WorkOS AuthKit, and PostgreSQL.

## Features

- **Sign up, sign in, and sign out** with WorkOS AuthKit
- **Profile**: name, username, bio, and picture, plus a public profile other players can view
- **Sport preferences**: sports, skill level, city, travel distance, group size, and casual or competitive play
- **Availability**: add, edit, and remove the times you're free
- **Find players** by sport, skill level, distance, group size, and day
- **Play requests**: send, accept, decline, cancel, and reschedule; accepted requests become scheduled matches
- **Match history**: completed matches with the result and winner

## Running locally

1. Install [Node.js](https://nodejs.org) 20+ and [PostgreSQL](https://www.postgresql.org/download/) (on a Mac, [Postgres.app](https://postgresapp.com) is the easiest).
2. Create a database:

   ```bash
   createdb sportsmatch
   ```

3. Copy `.env.example` to `.env.local` and fill in the WorkOS keys from the WorkOS dashboard. Change `DATABASE_URL` if your database isn't at `postgresql://localhost:5432/sportsmatch`.
4. Install packages and start the app:

   ```bash
   npm install
   npm run dev
   ```

5. Open [http://localhost:3000](http://localhost:3000).

The tables in [db/schema.sql](db/schema.sql) are created the first time the app connects, so there's no separate setup step.

To try the app with other players, load the mock players in [db/seed.sql](db/seed.sql) (start the app once first so the tables exist). Running it again resets them.

```bash
psql sportsmatch -f db/seed.sql
```

## Code layout

- `app/(app)/` – the signed-in pages: profile, availability, preferences, players, requests, and matches
- `app/sign-in`, `app/sign-up`, `app/callback` – WorkOS sign-in routes
- `lib/db.ts` – all database queries
- `db/schema.sql` – the database tables
