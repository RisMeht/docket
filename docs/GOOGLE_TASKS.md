# Google Tasks import (3.25.0, Dec 15 2026)

Read-only, one way, Google → Docket. Each Google list the student keeps on becomes its own Docket
list. New, renamed, re-dated, finished or deleted tasks in Google follow into Docket. Docket never
writes to Google. Settings > Calendars > Google Tasks: connect, turn lists on or off, Sync now,
Disconnect (keep or remove the imported tasks).

## How it works
- `src/lib/google-tasks.ts`: OAuth URL, token refresh, sync, disconnect (revokes the token).
- Two runtime tables, created on first use like `RewardBoard` (no Prisma migration):
  `GoogleTasksLink` (encrypted tokens, which lists are on, last sync, last error) and
  `GoogleTaskMap` (Google task id → Docket task id, Google's `updated`).
- Sync runs: right after connecting; once a visit when the page is idle (only in browsers that have
  seen it connected, at most every 10 minutes); on Sync now; and in the daily `/api/cron/sync`.
- It reuses the Google Calendar callback (`/api/google-calendar/callback`). States starting with
  `tasks.` go to the Tasks flow, so **no new redirect URI** is needed.
- Dates: Google keeps a date only, so a task lands at 11:59 PM that day in the student's time zone
  (same as typing "Friday").
- Tasks already finished in Google before the first import are skipped.

## What Rishaan needs to do in Google Cloud (same project as Sign in with Google)
1. **APIs & Services > Library > Google Tasks API > Enable.** Without this, connecting works but the
   first sync fails with "Couldn't reach Google Tasks".
2. **OAuth consent screen > Data access (Scopes) > Add** `https://www.googleapis.com/auth/tasks.readonly`
   ("See your tasks"). It's a **sensitive** scope (not restricted), so no security assessment
   (CASA) is needed.
3. **Verification.** Until Google verifies the sensitive scope, people see the "Google hasn't
   verified this app" screen (Advanced > Go to Docket) and the app is capped at 100 new users for
   that scope. To verify (usually a few days to a few weeks):
   - Home page and privacy policy on the verified domain (docketplanner.me) are already in place.
     Add one line to the privacy policy: Docket reads Google Tasks only to show them in Docket,
     never changes them, and deletes the copy when you disconnect (Limited Use).
   - Record a short unlisted YouTube video: sign in, Settings > Calendars > Connect Google Tasks,
     show the consent screen with the scope and the OAuth client id in the URL bar, then the
     imported lists in Docket.
   - Justification text: "Docket is a student planner. With the student's permission it reads
     their Google Tasks lists (read-only) so they appear next to their schoolwork. Docket never
     edits or deletes Google tasks."
   - Submit from OAuth consent screen > Verification center.
4. Nothing else changes: same client id and secret, same redirect URI.

School Google Workspace accounts may block third-party apps ("Access blocked"); the panel tells
students to use a personal account in that case.
