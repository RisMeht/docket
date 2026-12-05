# Docket project status

Updated Dec 5 2026. Only verified facts go here. Update it when something meaningful changes.

## Branches and releases

- `main` is production (docketplanner.me). Head `cfc803b` "Production: Google sign-in for the Docket phone app".
- `redesign` is the test site (test.docketplanner.me) and shares the production database. Head `8f5df98`.
- Test only, not in production: invite-classmates card (What's New 3.6.5) and phone app v1 in `mobile/`.
- PRs #118 to #127 are merged. Nothing ships to `main` without Rishaan's go-ahead.

## 1. Native app (iOS first, Android too)

Expo SDK 58 app in `mobile/`. Branch `claude/project-thread-in6dgu` builds on PR #128 (kept as the base by Rishaan's choice) plus the extras from the Mac redesign. Its PR into `redesign` replaces #128. Not merged, not in production.

Done and checked (simulator against a local copy of the backend, Dec 5):
- Design foundation: semantic light and dark colour tokens (`lib/theme.ts`) with the account's theme accent, nudged for contrast. Real Liquid Glass (`expo-glass-effect`) on iOS 26+ for cards, bars, buttons and sheets, a system blur on older iOS and a tonal surface on Android (`components/ui.tsx`). Native date pickers from Expo UI (SwiftUI on iOS, Compose on Android).
- Today: time-of-day greeting with avatar, inbox bell and +, streak, gems and level, What's Next hero, This week strip, due today, calendar events, catch up, shortcuts, class updates.
- Assignments: Upcoming, Missing, Starred, Done, search, filters (class, tasks, hidden), long-press menu. Assignment page: instructions as native rich text with inline links, real attachments only, grade and rubric, Your plan (priority, reminder, estimate, planned day, list, notes) saved to the server.
- Tasks: full website parity (notes, status, due, class, priority, star, list, repeat, estimate, reminder, steps with AI breakdown, links, focus, delete), autosave, completion persisted.
- Calendar: week, month and agenda, all sources (Docket, Canvas, linked calendars, Google), create, edit and delete Docket events.
- Classes: grade summary, class tiles, class page with Work, Grades (what-if), Modules, Pages, Files, People, Syllabus. Grades page across classes.
- Inbox: messages and class updates with unread state and search, chat-style threads, replies and new messages with file attachments (uploaded to Canvas), discussions with threaded replies.
- Rewards on the website's engine and the same server state: level, streak, gems, daily box, quests, badges. Shop (featured drop, deal of the day, new, weekly picks, Winter Market, departments and shelves, previews, buy, wishlist), Locker (wear and take off, themes, avatar pieces), League (join, standings, leave). Every purchase goes through `/api/rewards`, so nothing is local-only.
- You: appearance and themes, Canvas, calendars, notes, flashcards (study with spaced repetition, edit, make from a note), focus timer (adds focus minutes to tasks), lists, hidden, files, insights, friends (requests, cheers, add by code), workspaces, invite classmates, notifications and email, account (name, time zone, email, delete), help with feedback.
- Check-off sound plays the equipped Rewards sound (synthesized natively from the website's recipes), respecting Calm mode.
- Checked live on the simulator: buying Mint (100 gems) and wearing it were saved on the server and survived an app restart; light and dark mode.
- Typecheck and lint pass.

Outstanding:
- Install this build on Rishaan's iPhone and check it there (free Apple account builds expire after 7 days).
- Android: bundle only so far; needs a device or emulator run.
- Avatar pieces show colour previews, not the full drawn avatar the website renders.
- Google Calendar connect and school Canvas sign-in open the website's sign-in page (external sign-in, by design).
- Push notifications need the paid Apple account.
- What's New entry when the app reaches students.
- In dark mode the native search field's magnifier draws black (system search bar, no colour option in react-native-screens).

## 2. Google sign-in and backend

- App sign-in uses a PKCE challenge, a 2-minute handoff code and `POST /api/auth/app-exchange`. Live on production.
- Neon free plan: the app refreshes only on launch, pull to refresh, and after 5 minutes in the background. A plan decision is waiting on Rishaan.

## 3. Website

- Terms and Privacy acceptance: work in progress on `claude/project-thread-a434qq`, untested, no PR. Still needs the full text, page styling, What's New and tests. Recommend a lawyer review before production.
- QA still needed on the test site: invite classmates, phone app v1.
- Visual refresh (`src/styles/refresh.css`: rounder glass, bigger page headings with an accent eyebrow, class-colour glow on What's Next, press feedback, 44px touch targets) on `claude/project-thread-in6dgu-web`, its own PR into `redesign`. Checked locally at 1440 and 390.

## 4. Product Hunt and social

- Docket launched on Product Hunt around Nov 8. The plan is to relaunch with the iPhone app.
- Instagram reel posted Dec 5. TikTok video in review. Instagram link still to add.

## 5. Marketing and creator outreach

- 10 creators emailed Nov 30, no replies yet. Follow-ups are drafted for Dec 7 to 10.
- Backlog, not started: turn on Vercel Analytics and finish Google Search Console verification.

## 6. School TV display

- Digital display slide (1920x1080 JPEG, 50 words). Round 1 was rejected, and the round 2 direction is waiting on Rishaan. Not submitted.

## Backlog (not started)

- Admin: bulk "Give gems" with preview, confirmation and an activity log.
