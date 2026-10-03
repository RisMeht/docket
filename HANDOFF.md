# Docket — handoff for a new Claude session

Read this whole file before doing anything. It's everything a fresh session needs to keep working on Docket the same way.

## What Docket is
- **Docket** (docketplanner.me) is a student planner built on top of Canvas LMS, made by Rishaan (a high-school student at The Nueva School, account `rismeht@nuevaschool.org`). It has real users.
- **Goal:** a complete, *simpler* replacement for Canvas — "easier than Canvas."
- **Look and feel:** Apple / Notion-inspired, liquid-glass UI, super smooth and quick animations, high contrast, as few buttons as possible.
- **Must NOT look "vibe-coded" / AI-made** (Rishaan's strongest recurring complaint, Oct 3). See "Anti-AI-look rules" below before touching UI or copy.
- **How Rishaan works:** usually sends screenshots, frequently says "revamp / make way better / smoother", and wants changes shipped (pushed live) every time.

## Stack and locations
- **Repo:** `/Users/rismeht30/Developer/docket` (GitHub, branch `main`; pushing to `main` deploys to Vercel production automatically). New work goes to the `staging` branch first for testing (see the ship routine).
- **Framework:** Next.js 16 (App Router, *new conventions — read `node_modules/next/dist/docs/` before unfamiliar APIs*), React 19, Tailwind v4, framer-motion, SWR, luxon, Prisma 7.
- **Database:** dev is SQLite (`dev.db`); prod is **Neon Postgres** via the Vercel marketplace (project `neon-cinnabar-globe`, Launch plan, compute capped at 0.25 CU, scale-to-zero, chosen to keep cost low).
- **AI:** OpenRouter, model `openai/gpt-4o-mini` (cheap on purpose); see `src/lib/ai.ts`. The assistant lives at `src/app/api/ai/agent/route.ts`. Its `INSTRUCTIONS` contain a **DOCKET GUIDE** — keep that guide updated whenever features or menus change.
- **Push notifications:** web-push with VAPID env vars; service worker at `public/sw.js`. A GitHub Actions cron (`.github/workflows/tick.yml`) calls `/api/cron/tick` hourly.

## Every change: the ship routine
1. `npx tsc --noEmit -p .` and `npx eslint <changed paths>`. Fix new errors; a few lint errors/warnings are pre-existing.
2. `npm run build`, then **always** `npx prisma generate` afterwards. The build regenerates the Postgres client and breaks local dev otherwise.
3. Commit, ending the message with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`, then push to the **`staging`** branch (`git push origin HEAD:staging`). **Every change goes to the test site first: test.docketplanner.me** (Vercel preview of `staging`; also `docket-git-staging-rishaandesigns-7518s-projects.vercel.app`). **Only push to `main` (production, docketplanner.me) when Rishaan explicitly says to deploy/ship to main**, then fast-forward `main` to `staging`.
4. **Update this HANDOFF.md in the same commit** whenever features, files, rules or open ideas change. Rishaan relies on it to start new chats (an old chat got deleted once).
5. The build kills the dev server. Restart it with `preview_start {name: "docket-dev"}` (from `.claude/launch.json`, port 3000).
6. Tell the user to hard-refresh (⌘⇧R); open tabs keep running old code.

## Hard rules
- **Prod database changes** (`prisma db push` against Neon) need **fresh explicit consent via AskUserQuestion every time**. The protocol:
  1. `npx vercel env pull .env.production.local --environment=production --yes`
  2. `node prisma/build-production-schema.mjs`
  3. `DATABASE_URL=... PRISMA_USER_CONSENT_FOR_DANGEROUS_AI_ACTION="<answer>" npx prisma db push --schema=prisma/schema.production.prisma`
  4. **Delete `.env.production.local` immediately**, then run `npx prisma generate`.
- **Credentials and purchases:** never enter passwords or credentials, and never make purchases. Plan upgrades are done by the user.
- **School security:** refuse to bypass school security, spam or phishing filters, or Google admin blocks.
- **Recordings:** screen recordings saved in `/var/folders/.../NSIRD_screencaptureui_*` can't be read (macOS blocks them). Ask the user to save them to the Desktop. Frames can be extracted with the Swift `AVAssetImageGenerator` script in the scratchpad.

## How to verify UI changes
- Headless Chrome via CDP scripts. Sign in with a `docket_session` cookie from the local DB: the local test user is `cmukhvi4x0000cmd6x93hufwz` ("Perf Test"). Mint a session if the old cookie expired. Viewport 1440×900, then screenshot and Read the PNG.
- **Test data:** seed temporary data with `npx tsx` scripts **run from the project dir** (`import "dotenv/config"; import { prisma } from "./src/lib/prisma"`). Prefix seeded `canvasId`s with `seedtest-` and **always delete them afterwards**, restoring any test data you changed.

## Design and technical lessons (learned the hard way)
- **Tailwind v4 vs glass classes:** unlayered CSS beats utilities. `.glass`, `.glass-control` and `.glass-tint` set `position: relative`, so use inline `style={{ position: "absolute" | "sticky" }}` on glass elements.
- **Never fade a wrapper that contains glass.** opacity/filter/mask on an ancestor kills the children's backdrop blur and causes an end-of-animation "pop". Animate each glass card itself (see `src/components/motion/reveal.ts`, used by `PageTransition`, `TabsContent` and `FadeSwap`). The old `.stagger` CSS is intentionally a no-op.
- **Theme switches** use one `startViewTransition` crossfade, 260ms (`theme-provider.tsx`). Never ease every element's colors (it was laggy).
- **Animations:** quick and smooth. Dialogs open in 0.34s and close in 0.2s; menus use the `animate-menu-in/out` origin-aware keyframes.
- **Collapsing list rows:** use `collapseElement` / `useCollapseOnExit` / `Collapse` in `src/components/motion/presence.tsx`. They are gap-aware and close the whole section when its last row leaves.
- **Sliders** (`SlidingSegment`, `TabsList`): drag is handled by `src/lib/use-drag-select.ts` with window-level pointer listeners. Only the selected pill can be dragged, and it is always exactly one option wide.
- **Timezones:** always build calendar dates in the user's timezone (`useAssignments().timezone`). Store dates as ISO date strings, not DateTimes created before the timezone loads.
- **Postgres `contains` is case-sensitive.** Search filters in JS or on the client.
- **Archived classes:** `course.isActive && !course.archived` filters everywhere (`isCurrentCanvasCourse` in `src/lib/canvas/client.ts`).

## Anti-AI-look rules (Oct 3, 2026)
Rishaan said the app looked "vibe-coded". What was changed, and what to keep doing:
- **Icons:** Phosphor (`@phosphor-icons/react`), not Lucide. Always import from `@/components/icons` (it maps the old Lucide names to Phosphor, and turns `fill="currentColor"` into the filled weight and `strokeWidth >= 2.5` into bold). Add new icons there. Selected nav icons use `weight="fill"`.
- **Font:** the system font (SF Pro on Apple). No Inter or other web font. The stack is `--font-system` in `globals.css`.
- **No glows or gradients for decoration:** no coloured drop shadows (`shadow-[..._var(--accent)]`), no radial colour washes, no rainbow/conic borders, no Siri-style orbs. Primary buttons (`.glass-tint`) are a solid accent fill with a hairline edge. Class colour is shown as a solid band or dot, never a glow.
- **No sparkle icons** for AI. The assistant is a plain solid tile with a chat bubble (`AssistantMark` in `agent-drawer.tsx`). `Sparkles` in the icon module maps to a chat icon.
- **Corners:** radius tokens are restrained (`--radius-sm 6`, `md 9`, `lg 13`, `xl 17`). Buttons, chips and tabs use `rounded-[var(--radius-pill)]` (8px), not `rounded-full` capsules. Round is fine only for dots, avatars, switches and small circular icon buttons.
- **Workspace badge:** initials on a neutral square, or the emoji the user picked (never a default clipboard emoji).
- **Copy:** write like a person. No em dashes in UI text (use a comma or a period), no "calm, intelligent", "actually organized", "seamless", "you're all set", no slogans, no "Get started free →". Short, specific, plain. The landing page was rewritten this way; keep that voice. The assistant's prompt also tells it not to sound like a chatbot.
- **Motion:** page reveal 320ms with a 22ms stagger, tabs 280ms, tab pill slide 260ms. Rishaan wants a little animation, not none.
- **Installed desktop app:** the manifest uses `window-controls-overlay`, so Chrome shows no title bar. `.wco-drag` (in `app/layout.tsx` + `globals.css`) is the draggable strip, and `.app-frame` shrinks to fit. Already-installed apps pick this up when Chrome refreshes the manifest (or reinstall).

## Key features and files
- **Today** — `src/app/(app)/today/page.tsx`:
  - Canvas health alert (`src/components/canvas-health-alert.tsx`) when the token has expired or sync fails.
  - Plan tomorrow (`src/components/plan-tomorrow/`) and Customize (`src/components/dashboard/customize-dialog.tsx`, two-pane studio).
- **Assignment window** — `src/components/assignment/assignment-detail.tsx` plus `submit-panel.tsx` (turn in files/text/links; HEIC→JPEG conversion; auto-shrinks images to stay under Vercel's 4.5 MB limit; drafts autosave) and `writer.tsx` (full-screen writer). Deep link `?assignment=<id>` on any page opens it.
- **Teacher comments** — fetched live from Canvas with the submissions (`/api/submissions`, `useAllSubmissions`), shown in the assignment window (`AssignmentComments` in `submission-history.tsx`, with reply box).
  - **Inbox:** `src/lib/inbox-feed.ts` adds a `kind: "comment"` row per assignment with teacher comments (unread if newer than 7 days and not opened; read state in localStorage). The Inbox has a Comments filter and shows the thread with a reply box and an "Open assignment" button.
  - **Opening one:** `?assignment=<id>&comment=<commentId>` opens the assignment window, scrolls to that comment and outlines it for ~2s. Used by the bell (comment notifications have `batchId` `comment:<assignmentId>:<commentId>`), push notifications (`comment-notify.ts`), Today's "From your teachers", search and the class page. Helpers: `feedItemHref`, `feedKindLabel`, `markFeedItemOpened`.
- **Calendar** — `src/app/(app)/calendar/page.tsx`, the default view is Week.
  - **Data:** `src/components/calendar/calendar-data.tsx` (`useCalendarItems` merges Google, calendar links, Canvas events and assignments; `AgendaList`).
  - **Grid:** `time-grid.tsx` (Apple/Google-style; assignments are **not** in the grid — they're in a liquid-glass "due" strip under each day's date).
  - **Side panel:** always showing (the user prefers it); a Due section first, then Schedule.
  - **Details:** `event-detail-dialog.tsx` (`ItemDetails`; colour picker; assignments open the regular assignment window).
  - **Event colours:** `src/lib/event-colors.ts` (auto-match class by name; per-event-name overrides stored in localStorage).
  - **Event creation:** removed (the school's Google admin blocks OAuth). `new-event-dialog.tsx` still exists but is unused.
- **Calendar links (ICS)** — `src/lib/ics-calendar.ts` (60 days back to 120 days ahead, no cap) and `src/components/settings/external-calendars-card.tsx` (step-by-step "Secret address in iCal format" guide). This is how Rishaan's school and Cross Country calendars come in.
- **Google Calendar OAuth** — `src/lib/google-calendar.ts` (all visible calendars). It's blocked for Nueva accounts, so effectively unused for him.
- **Other pages and components:**
  - Search: `src/components/app-shell/command-palette.tsx` (instant client-side search, preview pane, Ask Docket, Tab to ask).
  - New task: `quick-add-dialog.tsx` with `src/lib/parse-task.ts` natural-language parsing.
  - Notes: `src/app/(app)/notes/page.tsx` (autosaving editor).
  - Class pages: `src/app/(app)/courses/[courseId]/page.tsx` (Work / Updates / Materials).
  - Sidebar: `src/components/app-shell/sidebar.tsx`. Settings: `src/app/(app)/settings/page.tsx`.

## Where things were left (Oct 3, 2026)
- `main` = docketplanner.me, still at the commit before the anti-AI redesign. `staging` = test.docketplanner.me, which has everything below. **Waiting on Rishaan to say "deploy to main".**
- **Oct 3 (on staging only):** the anti-AI redesign above (icons, font, flat buttons, corners, assistant button, no glows, plain copy across the app and landing page, faster page/tab switches), the mini-calendar selected day without a glow, the class page's colour band, Chrome app without a title bar, teacher comments in the Inbox plus notifications that open the exact comment.
- **Earlier (live on main):** redesigned Today, assignment window, Plan tomorrow, Grades, Calendar and Notes; Settings tabs; teacher comments in the assignment window; uploads over 4 MB; tutorial; a more capable assistant; the phone app (offline mode, badge, pull to sync); the test-site badge and staging-host handling in `src/proxy.ts`.
- **Open ideas the user might ask for next:**
  - More de-AI work: the landing hero's floating tilted cards and the scene artwork weren't touched (Rishaan said he "kinda" likes the landing page).
  - Further calendar polish: when many events overlap, columns get narrow.
  - A left-sidebar revamp (they mentioned it once, unclear).
  - Docket-native events: would need a prod DB migration with consent.

## Cloud (claude.ai/code) sessions
- The repo is cloned to `/home/user/docket` and there is no `preview_start` or Vercel login, so skip steps 5–6 of the ship routine there and verify with headless Chromium (Playwright, `/opt/pw-browsers/chromium`; install `playwright-core` in the scratchpad, not the repo) against `npx next dev`.
- Local DB setup in a fresh container: write a `.env` (gitignored) with `DATABASE_URL="file:./dev.db"` plus random `SESSION_SECRET` / `CANVAS_TOKEN_ENCRYPTION_KEY` / `CRON_SECRET`, run `npx prisma migrate deploy`, then bring the file up to the current schema with `npx prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --script` applied through `better-sqlite3` (`prisma db push` asks for consent even locally). Sign up `smoketest@example.com` through `/api/auth/signup`, then `npx tsx prisma/seed.ts`. In the browser, set localStorage `docket-tour-seen`, `docket-missing-tip-seen` and `docket-install-dismissed` to `1` to skip pop-ups. Comments need a Canvas connection, so mock `/api/submissions` and `/api/auth/me` with Playwright routes.
- npm here is older than Vercel's: if you add or remove a package, check that `package-lock.json` only changes the entries you touched (it can strip `libc` fields), and hand-edit it back if not.
- Push to the session's own `claude/...` branch **and** `git push origin HEAD:staging` (so it deploys to test.docketplanner.me). Never push to `main` unless Rishaan says to deploy.
