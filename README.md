# Docket

A premium student planner that connects to Canvas LMS and turns assignments
into an accurate, intelligent, genuinely pleasant-to-use planner.

## Stack

- **Next.js 16** (App Router, Turbopack, React 19)
- **TypeScript**, **Tailwind CSS v4**
- **Prisma 7** — SQLite locally (zero setup), Postgres in production (Neon / Vercel Postgres / Supabase all work)
- **Radix UI** primitives + hand-built design system (no component library dependency)
- Custom auth: httpOnly JWT session cookies (`jose`) + `bcryptjs` password hashing
- Canvas API tokens encrypted at rest with AES-256-GCM, decrypted only server-side
- **Vitest** for the accuracy-critical assignment-status classification and Canvas-sync logic

## Local development

```bash
npm install
cp .env.example .env   # then fill in the three secrets below
npm run db:migrate     # creates prisma/dev.db (SQLite)
npm run dev
```

> **Careful with `vercel link` / `vercel env pull` in this directory.** They
> write `.env.local`, which Next.js loads with *higher* priority than
> `.env` — so it silently overrides your local SQLite `DATABASE_URL` with
> production's Postgres one, and every local API request breaks (Prisma
> correctly refuses to run rather than connect, since the client on disk is
> generated against the SQLite schema — no data gets touched, but dev stops
> working). If you need it for a one-off deploy/migration task, delete
> `.env.local` again afterward.

Generate the three required secrets:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"  # SESSION_SECRET
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"      # CANVAS_TOKEN_ENCRYPTION_KEY
node -e "console.log(require('crypto').randomBytes(24).toString('hex'))"         # CRON_SECRET
```

`DATABASE_URL="file:./dev.db"` works out of the box for local dev — no database
server to install.

### Seeing the app without a real Canvas account

Sign up in the app, then run:

```bash
npm run db:seed
```

This seeds four demo courses and thirteen assignments (`prisma/seed.ts`) covering
every status — missing, overdue, due today, completed, excused, upcoming, and
no-due-date — against whichever account's email is set at the top of that file
(defaults to `smoketest@example.com`).

### Tests

```bash
npm test
```

Covers the assignment status classifier (`src/lib/status.ts`) across timezone
edge cases, submission-type edge cases, and the Canvas-sync upsert logic that
guarantees Docket-only fields (stars, priority, notes) are never clobbered by
a re-sync.

## Architecture notes

- **Status classification** (`src/lib/status.ts`) is the accuracy-critical
  piece: it never marks something "overdue" just because a due date passed —
  it checks completion, excusal, Canvas's own `missing` computation, and
  submission type (an item nothing could ever be submitted for is never
  overdue, no matter how old).
- **Sync** (`src/lib/canvas/sync.ts`) paginates every Canvas list endpoint,
  upserts on `(userId, canvasId)` to prevent duplicates, and only ever writes
  Canvas-owned fields — `starred`, `priority`, `completedOverride`,
  `personalNotes`, `listId` are never touched by a sync. Assignments Canvas
  stops returning are soft-deleted (`deletedAt`), not hard-deleted, so notes
  and history survive.
- **Auth gating** happens in `src/proxy.ts` (Next 16's replacement for
  `middleware.ts`), which verifies the session JWT before any page outside
  `/`, `/login`, `/signup` is served.
- **Canvas tokens** are encrypted with AES-256-GCM (`src/lib/crypto.ts`)
  before being stored, decrypted only inside server-only sync/API code, and
  never sent back to the browser after saving.

## Deploying to Vercel

1. Push this repo to GitHub.
2. In Vercel: **New Project** → import the repo.
3. Add a Postgres database: Vercel dashboard → **Storage** → **Create Database**
   → Postgres (or connect a Neon/Supabase instance) → this sets `DATABASE_URL`
   automatically for you.
4. Add the remaining environment variables (Project → Settings →
   Environment Variables):

   | Variable | Value |
   |---|---|
   | `DATABASE_URL` | set automatically if you used Vercel's Postgres integration; otherwise your Postgres connection string |
   | `SESSION_SECRET` | random 48+ byte string (see command above) |
   | `CANVAS_TOKEN_ENCRYPTION_KEY` | random 32-byte base64 string (see command above) |
   | `CRON_SECRET` | random string — protects `/api/cron/sync` |
   | `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | optional — enables "Continue with Google" (see `.env.example` for setup) |
   | `GEMINI_API_KEY` | optional — first choice for all AI features; use a Google AI Studio project on the Free tier ([create key](https://aistudio.google.com/apikey)) |
   | `OPENROUTER_API_KEY` | optional — paid fallback if Google fails or reaches its limits; also works alone ([create key](https://openrouter.ai/keys)) |

   Every optional variable degrades gracefully when unset — the app works
   fully without any of them, just without that one feature.

   With both AI keys, Docket tries Google first and pays OpenRouter only when
   that attempt fails or returns unusable output. Keep the Google project on
   the Free tier: Docket cannot inspect billing status or prevent charges if
   you enable Google's paid tier. Google free-tier content may be used to
   improve its products. See [AI routing and setup](docs/AI-ROUTING.md).

5. Deploy. The build runs `prisma generate && next build` automatically via
   `package.json`.
6. After the first deploy, run the initial migration against the production
   database once:

   ```bash
   DATABASE_URL="<your production postgres url>" npx prisma migrate deploy
   ```

7. `vercel.json` already registers a cron job (`/api/cron/sync`, daily at
   13:00 UTC) that re-syncs every connected user — Hobby plans are limited to
   one run per day; on Pro you can tighten the schedule (e.g. every 6 hours)
   for fresher auto-sync. Manual "Sync now" in Settings always works
   regardless of the cron schedule.

Docket is a from-scratch app, not affiliated with or endorsed by Instructure, Inc.
