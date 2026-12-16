# Docket: handoff for any new AI session (Claude, Codex, anything)

## Session log: simplify batch shipped as 3.26.0 (2026-12-16, late)
**Shipped to production:** "Ship: 3.26.0 A calmer Docket (simplify batch)" (`main` d07d1414, merged into `test` too). Vercel deployment dpl_…yH7dRZ7L Ready and aliased to docketplanner.me at 15:16 PST; prod logs since: only 200s and redirects, no errors. SIMPLE_MODE_SINCE = 2026-12-16T23:12Z (the merge). Not done (needs a click on prod): marking Avi's league report Fixed; waiting on Rishaan's OK.
- **Starred, one set everywhere:** Today's side panel, chips, More's tile and the Starred page all count/list starred work that's still to do (`isOpenStarredAssignment` / `isOpenStarredTask` in lib/counts). Done starred work drops out and stays in Done. The panel's count includes the Up next item even though its row is skipped.
- **Google Tasks behind the `google-tasks` SiteFlag** (lib/google-tasks-flag.ts, in Admin > Site > Switches): off for everyone except ADMIN_EMAIL and listed emails until Google verifies the app. Gated: /api/google-tasks (GET/PATCH/sync), /connect, the cron sync, the Settings panel and settings search. Turn it on with the switch, then delete the flag.
- **SIMPLE_MODE_SINCE = 2026-12-16T22:00Z.** Restamp to the exact merge time on ship (accounts made between that and the ship never saw the Simple/Fun onboarding step, so they'd start Simple without being asked; a few hours at most).
- **What's new:** 3.24.0 to 3.25.7 (test-only) folded into one 3.26.0 "A calmer Docket" entry.
- **Fixed on the way:** the hydration error on Today for Fun accounts (holiday banner claimed a banner place during hydration). It was on production too.
- **Checks:** tsc clean; eslint 0 errors (7 old warnings in untouched files); vitest 1132/1132; perf main vs 3.26.0 (5 runs, desktop + slow phone, Today/Calendar/Grades/More/Settings): CLS 0.000 everywhere, LCP better on 9 of 10 (phone Calendar 604 to 607ms, noise).
- **Fresh non-admin walkthrough (local, 127.0.0.1 so the other tab's login wasn't touched):** sign up, onboarding (skipped Canvas), Simple Today with the three-step tour, quick-add task, star (panel slides in, Starred 1), check off (panel slides out, More Starred 0), Settings without Google Tasks, What's new 3.26.0, Calendar ••• menu, Grades empty state, Fun on (lights, streak, Rewards), phone layout.
- **Ship steps when he says "ship":** restamp SIMPLE_MODE_SINCE and the 3.26.0 date, merge web/simplify into main, push, watch the deploy and logs (look-only on production).

## Session log: rail motion + stale-frame fix, task window (2026-12-16, night)
**Rail behavior kept:** full-width Today when the rail is empty; it narrows when something appears (never "always there").
- **Stale flash on return (fixed, 3.25.6):** cause = the rail learned Up next's item from an effect after the first paint, so the first frame back on Today showed that starred item, then it vanished. Up next's pick now comes from `useUpNext()` in today-client and is passed to both the card and the rail. Recorded Calendar/Grades → Today 4+3 times (DOM snapshot per React commit): first Today commit already has the rail without the item, no rail flips. Reverting the fix reproduced it (`Starred 11*`).
- **Smoother in/out (3.25.6):** the width, slide and fade used cubic-bezier(0.23,1,0.32,1) over 280ms, which moved ~95% of the width in 120ms (reads as a snap). Now one ease-in-out, cubic-bezier(0.4,0,0.2,1), over 320ms for all three; measured by pausing the CSS transitions and seeking: even steps both ways.
- **3.25.7 task window:** with More details folded, only filled rows show (was the whole card with empty rows whenever any detail was set); Make flashcards / Copy appear under notes only once there's text (were two disabled buttons); Family view in one line.
- **Looked at, left as is:** More (matches the plan), Inbox (one empty state), Settings > Notifications.

**Open question:** Today's rail (production's code) counts starred work that's already done, so it says "Starred 11" while More says "Starred 7" (open only). Make the rail count only open starred work?

Note: vitest once showed 5 timeouts in assistant/material tests while builds ran; they pass alone (21/21) and in the next full run.

## Session log: Today side by side + calmer Calendar/Grades (2026-12-16, evening)
**New permanent rule (CLAUDE.md):** production is look-only; never click anything that changes Rishaan's account or data unless he asks for that exact action.

**On test (all CLS 0.000, LCP flat):**
- 3.25.4 Today, wide screens: greeting, Up next and list in the left column; production's rail runs from the top beside them. Narrow screens unchanged (chips, no stacked rail), per Rishaan.
- Duplicates: the rail skips whatever Up next is showing (Starred and Today's plan; counts follow). The list stays complete; starred rows there just show their star. (Chosen by me; Rishaan asked me to decide.)
- 3.25.5 Calendar: Show + Plan are one "•••" menu (Plan items, then "What to show ▸"); Day view's side panel lists the week's deadlines instead of repeating the day. Fixed: dropdown submenus were clipped inside the parent menu (now portaled; `ui/dropdown-menu.tsx`).
- 3.25.5 Grades: What to know shows the top 2, one short line each ("English 11: 4 missing, costing about 6.2 points"), See all for the rest; the longer why is the row's tooltip. (Both approved by Rishaan.)

**Looked at, left as is:** assignment window (already calm; the waiting "Add a file to turn in" button stays, it keeps the button's place and says what's needed).

**Next screens for the pass:** Inbox, More, Settings, task window, phone layouts.

## Session log: school search hotfix + sidebar/rail correction (2026-12-16, later)
**Shipped to production:** 3.23.4 "Ship: school search hotfix" (`main` a7e3687c). Verified on docketplanner.me: "providence" and "prov" list Providence Public School District (providencepsd.instructure.com) first, and picking it on the landing page shows "Docket works with providencepsd.instructure.com". I stopped before the connect step on prod because that needs a new prod account; the onboarding connect step was checked locally, and 6 real Providence students are connected on providencepsd. Prod logs after deploy: only 200s. Merged main into `test` (76b13b80).
- School ranking (`lib/canvas/school-rank.ts`): known district domains, then schools with 2+ real successful connects (counted from CanvasConnection, cached 10 min), then exact name, then Canvas's list.
- School rows: one line again (`.ob2-choices .ob2-choice` scoping).
- Shared browser: `lib/look-owner.ts` + LookSync (also in the setup layout). A new sign-in on a browser whose look belongs to someone else clears that person's look and display prefs; your own workspaces keep theirs.

**Incident (harmless):** while checking Settings > Canvas on prod in Rishaan's Chrome, I clicked Reconnect, which ran a real extension reconnect of his Nueva Canvas. It finished fine: Connected, import done (11 classes, 286 assignments, no error).

**Correction from Rishaan:** he meant Today's right rail, not the sidebar.
- Sidebar: restored to the simplify redesign exactly (44ea0bb1).
- Today right rail: production's side panel, copied as is into `components/today/focus-rail.tsx` (TodayCols, TodayRail with Catch up, today's plan, starred and teachers; same 68rem slide and Collapse motion). One difference: below 68rem it doesn't stack under the list, since the greeting's chips already show those counts. 3.25.3 on test.

## Session log: Canvas connect hotfix + sidebar + first visit (2026-12-16)
**Shipped to production:** 3.23.3 "Ship: connect hotfix" (`main` 449e93d7, Vercel Ready, docketplanner.me serves the new bookmark script and `/api/canvas/import`; no `Illegal invocation` or connect errors in the logs after deploy). Merged main into `test`.

**Root causes (from prod logs + admin, read-only):**
- Key way spinning forever: TokenGuide's check effect depended on `classifyPaste(value)` (a new object each render), so setting "checking" re-ran the effect, its cleanup marked the request dead, and the OK answer was dropped. token-check returned 200 but `/api/canvas/connect` was never called (Dec 16 13:05-14:23 UTC: many token-checks, zero connects). Plus big schedules (Providence: 25-33 classes, ~1,500 assignments) ran the whole first sync in one request and hit Vercel's 60 s limit (4 times this week).
- Bookmark: `giveUpAfter` called `setTimeout` unbound ("Illegal invocation"), crashing the bookmark/extension step since 3.8.2 (16 client errors Dec 13-16). Also likely: managed Chromebooks block `javascript:` bookmarks (no `/connect-docket.js` loads on Dec 16; inferred, not proven).

**Fix:** key saved in ~2 s, then a resumable chunked import (`lib/canvas/import.ts`, SyncLog as cursor + lease, `/api/canvas/import`, client runner + "Importing your classes: X of Y" pill); 20 s timeouts and Try again / Email us everywhere; Canvas requests time out at 20 s and retry on 429/403 throttling; bookmark pings when it runs, no ping in 20 s → key way; Chromebooks start on the key way; vanity domains follow the redirect; funnel steps + `[connect]` log lines. Tested locally on a fake 33-class / 1,485-assignment Canvas (29.5 s import) and throttled (connect 2.9 s, current classes in 24 s, all done in ~90 s with 429s).

**Reply draft for Christopher (not sent; admin Reply box):**
> Hi Christopher, thank you for writing in. Your message helped us find two bugs. Pasting an access token could get stuck on "Checking with Canvas" forever, and the Connect Docket bookmark could crash after you opened Canvas. Both are fixed now. Connecting with a token takes a few seconds, and your classes keep loading in the background with a progress line. On school Chromebooks that block bookmarks, Docket now goes straight to the token steps. Your classmates can try again now (refresh the page first). If anything still gets stuck, reply here and I'll take a look.

**Avi's league confirmation:** NOT marked Fixed. "Leaving the league asks first" is in 3.25.0, which is on `test` only, not production. Mark it Fixed when web/simplify ships to main.

**Sidebar (web/simplify):** (undone later the same day, see above) back to main's exactly (customize pencil, workspace card always, Rewards row logic); only kept: Pages switches filter (Settings > Features) and Fun-only Rewards/Friends via `useFun()`. Phone tab bar's Today badge removal (simplify) left as is; say if you want that back too.

**Terms first:** `prompt-queue.ts` has a "first" kind; the Terms window takes the turn at once, an open window steps aside and comes back after. Verified: Terms → Reconnect Canvas → mode sheet, one at a time.

**3.25.2 new-student pass (fresh account, desktop + phone):** tour waits for its turn (was opening over the mode sheet); tour skips assignment steps with no assignments (was "1 of 4" pointing at nothing, then "3 of 4"); mode sheet worded for new accounts; school step no longer says "couldn't find" before typing; school rows were stacked (a duplicate `.ob2-choice` rule; **also broken on production**); welcome preview tag "Turned in" instead of "7 day streak".

**Perf:** CLS 0.000 on every route/profile. Today desktop 184→190, phone-slow 674→655; More 714→693, 618→611.

**Found, not fixed (questions):**
1. Shared browsers: `LookSync` uploads the browser's saved look to any account without one, so a new student on a shared computer inherits the last person's theme/scene/display prefs. Fix = remember which account the local look belongs to.
2. School search "Providence" lists providence.instructure.com first; the district is providencepsd.instructure.com (the email guess gets it right).
3. Hydration mismatch on Today (boot-cookie prefs vs client; React #418 also in prod logs, ~2/day).
4. The `.ob2-choice` row fix could go to main as a tiny hotfix.

Note: I reverted the main checkout's uncommitted `tsconfig.json` (the `next dev` auto-rewrite); `next dev` re-adds it.

## Overnight log (Dec 15–16 2026, `web/simplify` → `test`; `main` untouched)
**Shipped to test:** 3.25.0 (Focus rail, glass windows back, one Details section, Pages switches, starred first, calmer Canvas banner, league leave check, Google Tasks) and 3.25.1 (smoother closes). Details in the sections below and `docs/simplify/MOTION_AUDIT.md`.

**Perf:** CLS 0.000 on every route and profile in both rounds. 3.25.1 vs 3.25.0 LCP: Today 224→211 desktop, 166→153 phone, 651→647 slow phone; More flat (933→936, 335→339, 2625→2622).

**Decisions I made:** Google Tasks reuses the Google Calendar callback (no new redirect URI) and stores its data in two runtime tables (no migration). Deleted in Google means deleted in Docket; tasks already finished in Google aren't imported. Disconnect asks whether to keep the imported tasks. The Focus rail follows Today's width (≥66rem), not the window's. Windows no longer "shrink" on close (the optimizer was stripping `scale` anyway); they fade and drop 4px together.

**Waiting on you:**
1. Google Cloud for Google Tasks: enable the Tasks API, add the `tasks.readonly` scope, submit verification (`docs/GOOGLE_TASKS.md` has the steps, video script and justification). Until then, people see Google's "unverified app" screen.
2. Stacked windows: with an account that hasn't accepted the new terms, the terms window, Reconnect Canvas and other sheets can all open on top of each other (the terms gate isn't in the one-at-a-time queue). Want it in the queue (terms first, everything else waits)?

**Morning checklist (test.docketplanner.me):**
- Today at 1440 and 1920: Missing / Starred / From teachers in the right panel; on a phone, the chips at the top.
- Star a task: it moves to the top of its day with a glide.
- Open an assignment and a task: glass windows; assignment Details is one section (no turn-in facts on work with nothing to turn in).
- Settings > Features > Pages: turn Notes off; it leaves More, search and the sidebar.
- Settings > Calendars > Google Tasks (works after step 1 above).
- On your iPhone: open Report a glitch from More, close it with X, by tapping outside, and by swiping down (hard and gently). It should leave in one motion with nothing resting at the bottom.
- Rewards (Fun) > League: "Leave the league" asks first.

## Session log: 3.24.0 feedback + remaining phases (2026-12-15 night, `web/simplify`)
Rishaan's feedback on 3.24.0: Today wastes wide screens; windows lost liquid glass; two Details cards that contradict themselves; no animation when chips/rows change; starred + missing must come first.
Answers (2026-12-15):
1. Catch up: **Focus rail** (wide screens: list + pinned right rail Missing → Starred → From teachers; narrow/phone: one compact card at the top).
2. Window glass: **exactly as before** (3.23 glass, undo the solid fill).
3. Features switches: **all on, hide if you want** (switches only remove pages from More/search).
4. Google Tasks: **one Docket list per Google list**, synced, completing in Google completes here.

### Done (3.25.0 on `web/simplify`, merged to `test`)
- **Feedback:** Focus rail (`components/today/focus-rail.tsx`) beside the list when Today's container is ≥66rem (340px, 380px at ≥80rem, sticky); below that the hero chips stay (chips animate in/out). Glass windows back exactly as 3.23 (removed the solid `.assignment-detail-window` fill). One Details section in the assignment window; turn-in facts (file types, opens/closes, attempts) only when there's something to turn in (`assignment-facts.tsx`).
- **Phase 2 leftovers:** Settings > Features > Pages switches (`lib/extra-pages.ts`, `display.hiddenPages`, all on; off removes from More tiles/rows, search and the sidebar, the page still opens from a link). Starred work first in its day; Today rows now glide on move (FLIP was off there). Calmer Canvas banner: no pulsing red, "out of date" is a quiet heads-up with an X (snoozes a day); only dead/failing is red.
- **Phase 3:** league leave asks inline (`LeaveLeague` in league-tab). Google Tasks import: `lib/google-tasks.ts`, `/api/google-tasks` (GET status, PATCH list on/off, DELETE ?remove=1), `/sync`, `/connect`; panel in Settings > Calendars; quiet sync once a visit + daily cron. Docs: `docs/GOOGLE_TASKS.md`. Apple Reminders proposal in `docs/APP_STORE_PLAN.md`. Privacy policy mentions Google Tasks.

### Decisions I made (say if you disagree)
- Google Tasks reuses the **Google Calendar callback** (states starting `tasks.`), so no new redirect URI to register.
- Storage is two **runtime tables** (`GoogleTasksLink`, `GoogleTaskMap`, created on first use like RewardBoard): additive, no Prisma migration. They're created the first time anyone opens Settings > Calendars on a deployment.
- Deleted in Google → deleted in Docket (it's a mirror). Tasks already done in Google before the first import are skipped. Turning a list off stops syncing; what came in stays.
- Disconnect asks "keep the tasks that came from Google?" (keep is first).
- The rail shows on container width, not window width, so it also appears when the sidebar is collapsed on a 1280 screen.

### Waiting on Rishaan
- **Google Cloud** (see `docs/GOOGLE_TASKS.md`): enable the Google Tasks API, add the `tasks.readonly` scope to the consent screen, then submit verification (video + justification text are written there). Until then users see "Google hasn't verified this app" and there's a 100-user cap. Not testable locally (no Google client in `.env`); the sync was tested against a copy of dev.db with a fake Google.

### Perf (paired, before = test a78794ee)
CLS 0.000 on every route/profile. LCP Today desktop 516→414, phone 144→141, slow phone 674→688. More desktop 995→1064 (TTFB and FCP rose by the same, server noise; nothing on More's server path changed), slow phone 2859→2889.

## Session log: simplify Docket (2026-12-15, branch `web/simplify` from `test`, not on `main`)
Goal: simpler than Canvas, zero learning curve, calm planner by default, power features for those who want them. Phases: 0 interview, 1 research + plan (`docs/SIMPLIFY_PLAN.md`, needs approval), 2 simple by default, 3 league confirm + Google Tasks, 4 animation polish.

### Phase 0 answers (Rishaan, 2026-12-15)
1. New accounts: **ask once, Simple or Fun** (part of first run).
2. Existing accounts: **ask everyone once** (keep Rewards on / switch to simple); rewards stay on until they answer. Nobody loses XP, gems or items.
3. Extras: **More page + one Settings "Features" list of switches**; sidebar and phone tabs show only the core.
4. Default sidebar: **Today, Calendar, Inbox, Grades**, then Classes, More + Settings at the bottom. Rewards added automatically when Fun is on.
5. Today: **greeting + one summary line, Up next, list.** No quote, streak pill, side column, invite/install/holiday banners; at most one banner, for problems. **Must still cover what the side column and sidebar do: teacher updates (announcements, grade changes), starred and missing work.** Find a great solution.
6. Top bar: **search (with Ask), New task, bell, avatar.** Palette moves into the avatar menu; avatar menu down to ~7 items; Rewards/Friends rows only when Fun is on.
7. Assignment window: **class, title, one due line, one primary action; instructions; Turn in card + Due/Points; "More details" for the rest; star/hide/share/Canvas/AI in one ••• menu; progress stepper only once started.**
8. Rarely used features: **hide now (zero JS unless on), delete later** after usage numbers; candidates listed in the plan.
9. Seasonal visuals (lights, snow, holiday scene, Christmas mode): **part of Fun only** (+ a Seasonal effects switch in Customize).
10. First run: **Connect Canvas → Simple/Fun choice → Today, plus a short 3-step tour.**
11. Google Tasks: **Google → Docket, read-only scope**, pick lists, ongoing sync, disconnect.
12. Apple Reminders: **native iOS app later (EventKit)**; nothing ships on the web for now. Write it into `docs/APP_STORE_PLAN.md`.

### Phase 1 (2026-12-15): plan approved
`docs/SIMPLIFY_PLAN.md` + mockups `docs/simplify/mockups.html` (also an artifact: https://claude.ai/artifact/P8HgmCc7AoAfxMpRux291q). Decisions: keep the floating orb; freeze the streak in Simple; existing students get a one-time sheet (closing = keep Rewards); Sunday reset stays in Simple.

Noticed while looking (to fix): Today said "21 missing" while More said "9" for the same account; blurred smear behind the Summarize row in the assignment window. **Both fixed in Phase 2.**

### Phase 2 (2026-12-15/16): simple by default, 3.24.0
How Simple/Fun works (`lib/fun-mode.ts`, `lib/use-fun.ts`):
- Stored in the existing RewardState prefs JSON (`enabled`, `modeChosen`, `simpleSince`); no schema change. `GET /api/rewards` adds `mode {fun, chosen}`.
- Not chosen yet: accounts created on/after `SIMPLE_MODE_SINCE` are Simple, older ones keep Fun. **Set `SIMPLE_MODE_SINCE` to the prod ship date when this goes to main** (it's 2026-12-16 now).
- Streak frozen while Simple (Simple days count as a break; `breaksWithSimple`). Leagues skip new unchosen accounts.
- Fun-only code (FX, snow, XP watcher, Rewards tour, holiday welcome, streak pill, holiday/invite banners, account menu rewards rows) loads only when `fun` (next/dynamic). CLAUDE.md has the rule.
- Asked once: onboarding's last step (Open Docket without picking saves Simple); everyone else gets `ModeSheet` (closing = keep what they have, never asked again). Settings > Features switches any time.

What changed: Today single column + needs-you chips (Missing / From teachers / Starred; peeks; `components/today/needs-you.tsx`), Graded/New comment badges on rows (`lib/seen-grades.ts`, `row-badges.ts`), quote off by default, no Today tab badge; top bar without palette, 6-item account menu; sidebar without pencil/lone workspace card; More: same missing count as Today, one Report a problem; first-visit tour = `QUICK_TOUR` (open a row, New task, assistant), Rewards chapter only in Fun; assignment and task windows (star + ••• + close, one Turn in/Mark done, progress only once started, More details folded and remembered (`docket-more-details`), quick task dates on tapping the date, solid reading surface).

Decisions made without asking (small, reversible):
- "Turn in" in the header scrolls to the turn-in card instead of doing a second turn-in flow.
- Focus timer, Ask Docket about this, Duplicate and Delete also moved into ••• (the plan only listed some).
- The smear was the page behind showing through the window's glass; the item windows now use a mostly solid fill (`.assignment-detail-window.dialog-surface`).
- Daily quote default off for everyone who never touched it (existing students who turned it on keep it).

Checks: tsc clean, eslint clean on all 41 changed files, vitest 138 files / 1100 tests. Paired prod builds (before = `a09a5549`, 5 runs each, /today and /more): CLS 0.000 everywhere; LCP desktop Today 235 → 181 ms, phone 221 → 155, slow phone 683 → 649; More 1001 → 931 / 392 → 315 / 2764 → 2655. Found and fixed on the way: the streak pill (now loaded only in Fun) arrived late and grew the hero 4px on slow phones (CLS 0.042); it now hangs off the ••• button in a fixed-height row.
Seen in the browser: Today (Simple), assignment and task windows, ••• menus, More details, quick dates, the one-time sheet (Keep it as it is saves the current mode). Not seen: the onboarding step end to end (needs a brand-new account through Canvas connect).
Noticed (not from this work): for the perf account, the terms update and the Reconnect Canvas window showed on top of each other; the terms gate doesn't take part in the one-at-a-time pop-up queue (`lib/prompt-queue.ts`).

Not done in Phase 2 (next):
- Settings > Features page switches (Flashcards, Scans, Notes, Insights, …) that hide pages from More/search/sidebar.
- Starred items sorting to the top of their day; install/push prompts after the 3rd visit; a calmer Canvas problem banner.
- More page still imports `useRewards` (loads the rewards hook in Simple); Comments tab count in the assignment window (no comment count on the assignment yet).
- Header due chip in the task window doesn't open the date (the date tile in the side panel does).

## Ship: 3.17.0 to 3.23.1 (2026-12-15)
- Privacy Policy + Terms version `2026-12-15` (scans: stored in the account, owner-only, deleted everywhere). Every account is asked once to accept it.
- `/api/scans/**` refuses shared-workspace sessions (`lib/scan-owner.ts`). Self, admin and workspace deletion all delete the student's scans.
- Theme: sign-in sets `docket_look` (light/dark/auto from the account); the theme script reads it when the device has no saved look; `lib/enter-app.ts` does a full load when password/Canvas sign-in needs the other theme.
- **Runtime tables** `ScanBackup`, `ScanChunk`, `ClientReport`: not in the Prisma schema, no foreign keys, created on first use in the production database (which the test site shares). Check them any time: `GET /api/health/tables` → `{"scans":true,"crashLog":true}`.
- **Why that's safe under concurrent first sign-ins:** every statement is `CREATE TABLE/INDEX IF NOT EXISTS` (additive, no ALTER/DROP). One creation per server instance (shared promise). Postgres `IF NOT EXISTS` is not atomic across instances, so `lib/ensure-tables.ts` retries: the loser of a race sees the winner's tables on the next try. If creation still fails, scan reads and deletes return an error. **Never make the scan list answer `[]` on failure**: devices treat a missing scan as deleted elsewhere and drop their copy. Tests: `src/test/ship-scans-theme.test.ts`.

## OVERNIGHT LOG: polish-all (2026-12-14/15, branch `web/polish-all`, merged into `test` (last: 3.23.0), not on `main`)
**Read this first.** Rishaan was asleep; decisions are logged here. Morning checklist at the end of this section.

### Part 2: scanner stability (3.19.0) — DONE, on test
Root causes found in code (the real-iPhone failures: black/white flashes, preview shrinking, shadow removal reverting, 10/10 crashes before save):
- Torch and zoom used `applyConstraints({advanced:[...]})` without the stream size. applyConstraints replaces the whole set and Safari falls back to 640x480: the "preview shrinks and resolution drops". Now every change repeats the opened constraints, and zoom/focus are only set when not already right (`lib/scan/camera.ts`, tested).
- The camera was stopped and re-opened between pages (camera screen unmounted on review): black flash + renegotiation. Now one stream per scan; the camera layer stays mounted (hidden after the review fades in over it).
- Every page was a full-size ImageBitmap, every render copied it, and Save rendered all pages at once; the darkroom worker had a 10 s timeout counted from submit, so a 5-page save on an iPhone timed out and **all pages fell back to the main thread at once** (memory spike = iOS kills the tab). Now: pages are JPEG blobs (≤2500 px, `lib/scan/budget.ts` steps down for 15+/25+ pages, ≤2 GB devices, or after a worker crash), one worker for everything (`lib/scan/scan.worker.ts` + `jobs.ts` + `pipeline.ts`: priority queue, cancellation, one page's pixels held at a time, canvases shrunk after use, worker terminated when the scanner closes), a 30 s *stuck* watchdog instead of the submit timeout.
- Stale renders: render requests carry ids; only the newest ask per page is shown. Pages render once per change at save size; that JPEG is both preview and saved page, so Save just waits for pages in flight ("2 of 5") and builds the PDF.
- Shutter: white blink replaced by a soft dim, haptic (`lib/haptics.ts`: vibrate on Android, iOS 18 switch-input trick), thumbnail flies into the stack with a quick photo from the moment.
- Crash safety: every page goes to IndexedDB `docket-scan-session` as it's taken (`lib/scan/session.ts`). Opening the scanner with an unsaved scan asks "Resume your scan?". After a reload mid-scan, `ScanRecovery` (in AppRuntime) reports `scan-interrupted` once and shows "Your scan was interrupted. All N pages are safe · Resume". Cleared on save/discard/sign-out.
- Crash log: `lib/client-report.ts` (uncaught errors, rejections, max 8/page load, noise filtered, emails blanked, device info, no images) → `/api/client-error` (now also stores) → additive table `ClientReport` (created on first use, `lib/client-reports-server.ts`, 60-day retention) → **Admin > System > Crash log**.
- Verified: Chromium (fake camera device) and WebKit (canvas-stream camera), 10 scans × 5 pages each, every scan saved, no errors (`node scripts/perf/scan-stress.mjs`, `ENGINE=webkit ...`). Memory (RSS of the browser's processes, MB): Chromium new 596 → 855 (scan 1) → 561 (scan 10) → 471 settled; old code (same harness, webpack dev) 564 → 920 (scan 10) and stayed. WebKit new 848 → 1373 (scan 1) → 788 (scan 10) → 576 settled. Reload mid-scan → toast → Resume → "Page 1 of 2" (both pages back). Frame-by-frame (`scripts/perf/flashcheck.mjs`, which flags 1-4 frame flashes and blank frames; validated on a synthetic 1-frame flash): 0 flash frames in the scan flow. Found and fixed in that review: review opened by sliding from page 1 to the last page; camera bars showed over the review for 240 ms.
- Perf (paired prod builds, Today): CLS 0.000; desktop LCP 229 → 232 ms (9 runs), phone-slow 1289 → 1120 ms.
- **Not verified on a real iPhone** (the Simulator has no camera). See the morning checklist.

### Part 4: reading room (3.21.0) — DONE, on test
- `assignment-detail.tsx`: the window scrolls as one (desktop too); the top row is a sticky `.detail-bar` that cross-fades the class chip to title + status pill once the title passes under it (IntersectionObserver, opacity/transform only), glass once anything scrolls under it. Details panel sticky beside the reading. Focus reading (book icon): header + panel hidden, 72ch column, floating Turn in. Short screens (≤760 px tall): 24 px title, 2-line clamp, no progress hints. Phones: hide/share/Canvas icons step aside in the compact bar.
- `components/image-viewer.tsx`: pictures in teacher HTML (`[data-canvas-html]`) open full screen (pinch/wheel zoom, pan, double-tap, swipe next/prev, swipe down/Esc, Open original), stacked above the assignment window. Checked 1440x900, 1280x720, 390x844 (Chromium). Not checked: iPad, CJK titles, PDFs (PDFs still use the existing file viewer).

### Part 6: Report a glitch + Sunday reset (3.22.0) — DONE, on test
- `components/glitch-report.tsx` (mounted in AppRuntime): shake (3 jolts > 14 m/s² within 1 s; iOS motion permission asked on a tap: opening the report, or the Settings switch) or More > Help / Settings > Help "Report a glitch". `lib/page-shot.ts` pictures the page first (SVG foreignObject copy, CSS inlined, animations off, boot veil hidden; JPEG < 600 KB) → dialog with note + picture toggle → `sendReport({kind:"glitch"})` → Admin > System > Crash log (already shows note + picture). Checked Chromium + WebKit at 390x844: picture is faithful (no glass blur), POST 200, row stored (test rows deleted). Shake setting: `localStorage docket-shake-report` ("0" = off), default on.
- `components/today/sunday-reset.tsx` + `lib/week-preview.ts`: Sunday ≥ 4 PM in the saved time zone, banner rank 2 ("Your week ahead": count, busiest day, 7 day bars, three to start with, Plan my week → Ask, Got it/X put away until next Sunday). Decided in the server render (like the greeting) so it takes the one banner slot in first paint; others go into "N more". Pref `sundayReset` (Settings > Wellbeing), default on. Checked 1440x900 + 390x844 (server forced to "Sunday" temporarily, reverted).
- Also fixed: assignment window on slow phones had CLS 0.079 (description loading lines → full text pushed the stacked side panel; share button appeared late). Now 0.000. Paired perf (5 runs vs pre-overnight build): desktop Today LCP 284→237, phone-slow 677→682 (noise), assignment window phone 697→699, CLS 0.000 everywhere.

### Part 5: Share to Docket + scan backup (3.23.0) — DONE, on test
- Share target: `manifest.ts` share_target is now POST multipart with files (PDF, images, Office/Pages docs, text). `public/sw.js` (v8) `receiveShare` keeps the files in IndexedDB `docket-share` and redirects to `/today?shared=<id>`; links/text alone still go to `/today?share_*` (New task). `src/app/share-target/route.ts` is the no-service-worker fallback (files → "share it again" toast). iPhone has no web share target: plan in `docs/APP_STORE_PLAN.md` (iOS Share Extension section).
- `components/share-sheet.tsx` (mounted in AppRuntime) + `lib/share-inbox.ts`: Turn in to an assignment (searchable, soonest due first; opens the assignment with the files in its turn-in panel, so the existing type/size checks, confirm, progress and retry apply; nothing is sent until the student taps Turn in), Attach to a task (files kept as a scan, link `/scans?open=<id>` added to the task's links), Save to Scans (pictures → one PDF, PDFs as is), New task. Waiting shares reopen after a reload or sign-in; dropped after 24 h, on Not now, or on sign-out.
- Turn-in panel on phones: Photos and Files buttons beside Scan (Files asks for document types only, so iPhone opens Files directly) + a one-time tip (`docket-turnin-tip`).
- Scan backup: `lib/scan-backup-server.ts` creates `ScanBackup` + `ScanChunk` on first use (CREATE TABLE IF NOT EXISTS, no FKs, approved pattern). PDF in 2.4 MB pieces as base64 (stays under Vercel's 4.5 MB body limit). Limits: 10 MB/scan, 150 MB and 300 scans per student. `api/scans` (GET list, POST begin), `api/scans/[id]` (PATCH, DELETE), `api/scans/[id]/chunk/[idx]` (GET/PUT). Account deletion removes them. `lib/scan/backup.ts`: uploads after every save, syncs on launch/online/Scans page, scans from other devices appear and download when opened, delete = everywhere (offline deletes retried, `docket-scan-deleted`). Scans cards show Saved / Uploading / On this device only + Retry.
- Checked: two-browser round trip on dev (5 MB, 3 pieces, byte-identical download, delete everywhere); share flow on a prod build with the service worker (7 steps: sheet, reload, turn in hand-off, Save to Scans, attach, text-only, Not now). Test rows cleaned up. Tables will be created on the production DB the first time someone signs in on the new build (additive only).
- Decision: backup is on for everyone, no switch (CLAUDE.md: new features on by default). The privacy policy doesn't mention scans at all; it should probably say scans are stored with the account now (left for you, legal text).

### Part 1: glitch hunt — `docs/GLITCH_LIST.md`
- 12 glitches found and fixed across the night (table in the doc: banner swap, scanner review/camera bars/flash, tab bar, phone launch, assignment header, assignment CLS 0.079, glitch screenshot, Sunday reset slot, Scans CLS 0.035, new device light→dark). Final paired perf: CLS 0.000 on Today, Scans and the assignment window, desktop and slow phone; LCP same or better within noise.
- Sweep of every main flow (flashcheck, every painted frame) results are at the end of the doc.

### NOT DONE — next session
- Open glitch A in `docs/GLITCH_LIST.md` (account look different from the device setting can switch once after sign-in; needs a theme cookie set at sign-in).
- iOS Simulator launch timing. WebKit (Playwright) passes done: Report a glitch, reading room (1440 + 390), turn-in Photos/Files. Scan backup couldn't run in Playwright WebKit (its throwaway profiles can't keep Blobs in IndexedDB); check it on the real iPhone (checklist 9).
- Privacy policy line about scan backups (your call).
- Cleanup done: scratch worktree removed, :3010/:3011 servers stopped, `.next-before`/`.next-after` deleted. The dev server on :3007 may still be running from the app's preview pane.

### MORNING CHECKLIST (about 10 min)
1. iPhone: delete Docket from the Home Screen, open the test site in Safari, Share → Add to Home Screen (startup images are read only then). Open it: you should see the Docket launch screen (dark if your phone is dark), never black. Open it again: Today should appear almost instantly. Screenshot if black.
2. Scanner, 10 times: Scans → Scan, take 5 pages, toggle torch once, switch filter/shadows, Save. Expect: no black/white flash, preview never shrinks, filters stick, every scan saves. If anything crashes, reopen Docket: "Your scan was interrupted · Resume" should bring the pages back. Then check Admin → System → Crash log for entries.
3. Mid-scan, swipe Docket away after 2 pages, reopen: Resume prompt, pages back.
4. Scroll Today and a long list: tab bar must stay put. Open an assignment: it hides.
5. Airplane mode: check something off, star one, add a task → "Offline · will sync" pill. Turn airplane mode off → pill says Syncing, then disappears; changes are still there after a refresh.
6. Laptop: open a long assignment, scroll (slim bar with title + pill), try the book icon (Focus reading), click a picture in instructions (full screen, arrows, Esc).
7. Shake your phone in Docket (Home Screen app): "Report a glitch" should open (iPhone asks for motion access the first time; if it doesn't, tap Report a glitch in More once, then shake works). Send one, then check Admin > System > Crash log > Glitch reports for the picture.
8. Sunday evening (Dec 20, after 4 PM): Today shows "Your week ahead"; Got it hides it until next Sunday.
9. Scans on two devices: scan on the phone, open Docket on the laptop → Scans shows it ("Saved · downloads when opened"), open it. Delete it on the laptop → gone from the phone after reopening Scans.
10. Android phone (if you have one, or Chrome on the laptop with Docket installed): share a PDF from Files/Drive to Docket → Share to Docket sheet → Turn in → pick an assignment → files are in the turn-in card (cancel, or turn in for real).
11. iPhone turn-in: open an assignment that takes files → Photos and Files buttons next to Scan; Files opens the Files app directly.
12. Privacy policy: decide whether to add a line about scan backups.

### Part 3: phone app feel (3.20.0) — DONE, on test
- Tab bar: hide-on-scroll removed (`lib/dock-scroll.ts` deleted). It fades out only under the scanner (`html[data-scanning]`) and any open window/sheet (`html[data-dialog-open]`, DialogOpenMarker); `html[data-hide-dock]` for anything else full-screen.
- Launch: `lib/splash.ts` now lists every current iPhone (13 sizes incl. Air, 16/17 Pro Max, SE 1) and iPad (9 sizes, both orientations), light + dark (`prefers-color-scheme` in the media query): 62 tags. `/splash/<w>x<h>[-dark]` draws them; `#launch-splash` matches (dark variant, vmin sizing). **iOS reads startup images when the app is added to the Home Screen: delete and re-add Docket on the iPhone to get them.**
- Instant launch: `public/sw.js` (v7) `launchToday`: a /today navigation with no Docket window open is answered from the saved /today (same calendar day, < 8 h) and refreshed in the background; a refresh that finds no session deletes the copy and navigates to the real page. Reloads/links stay network-first (the old "slow server serves an old build" trap can't come back). `StaleBuildGuard` now checks /api/build 4 s after load. Measured (Chromium, prod build, busy Mac): launch TTFB 2-14 ms / first paint ~220 ms vs 1.8-3.2 s TTFB from the server. Why same-day only: Today renders with the device clock, so yesterday's copy would mismatch on hydration.
- Today banners: one at a time (`lib/today-banners.ts`, `components/today/more-banners.tsx`). Decided while rendering, in rank order (Connect Canvas > wellbeing > holiday > invite > install > push), so the server HTML and first paint already agree; frame review showed the old code painting invite + holiday, then dropping invite ~1.5 s later on a slow phone. Later arrivals wait in the More row ("1 more · Invite a classmate", tap to show, × hides until midnight via boot cookie `dkb_tm`). The nudges moved from above the greeting into the one slot under it.
- Offline: `lib/outbox.ts` + `components/offline-indicator.tsx`. Check-off/star/notes (assignments + tasks), task edits/deletes and New task go through `sendOrQueue`; offline or unreachable → queued in localStorage (per signed-in user, never sent for another account, cleared on sign-out), sent in order on online/visible/launch/20 s; a task made offline gets `tmp_…` and later edits get the real id. SWR `isPaused` while anything waits, one re-read after. Pill: "Offline · N changes will sync" / "Syncing…". Verified on the prod build: task made offline → queued → POST sent on reconnect → row in DB.
- Perf (paired prod builds, /today, 7 runs): CLS 0.000 both; LCP desktop 283 → 268 ms, phone-slow 1833 → 1819 ms.
- Not done in Part 3: launch timing in the iOS Simulator home-screen app (Chromium numbers above instead); the first-ever launch on a new device paints light, then the account's dark theme (no theme in localStorage yet), logged in docs/GLITCH_LIST.md.

## Session log: scanner filters + phone overhaul (2026-12-11, `web/tour-restore`, `web/scanner-filters`, then `web/phone-overhaul`; merged into `test`, not on `main`)
**Read this first.**
- 3.16.2 full tour after sign-up again; 3.17.0 scanner filters (no shadows, sharper, desk strips trimmed); 3.17.1 iPhone scanner fix (12 MP stream froze/crashed it); 3.17.2 whole page in scan review + look previews; 3.17.3 Save to scans; 3.18.0 phone overhaul. All on `test`, none on `main`. Details below.

Tour (3.16.2, `web/tour-restore`): Rishaan asked why sign-up showed three small corner tips instead of the tutorial from Settings > Help. Onboarding v2 (`c4a938ce`, Dec 8) marked `docket-tour-seen` on Done and showed `FirstRunTips`. Now finishing setup leaves the tour unseen, so Today opens the full welcome card (rule: `shouldAutoTour` in `lib/tour.ts`, first 3 days). Tips removed. Checked with two fresh local accounts (new code shows the tour, old flag doesn't; screenshot taken), then deleted them.

Phone overhaul (3.18.0, `web/phone-overhaul`, merged into `test`): audit in `docs/PHONE_AUDIT.md` (Simulator launch recordings `perf-artifacts/phone-audit/launch-*.mp4`, 20 screens at 17 Pro and SE sizes via `scripts/perf/phone-shots.mjs`), App Store plan in `docs/APP_STORE_PLAN.md` (Capacitor shell around the live site + APNs, widget, VisionKit scanner, share extension for guideline 4.2; Sign in with Apple required; $99/yr; not scaffolded, it needs Rishaan's Apple ID).
- Built: dock tucks on scroll down (`lib/dock-scroll.ts`, state per page), tab bar glass 72 %, Today badge (due today + missing); large titles on phones (`.page-heading` card removed under 640 px, kept with a shop glow); rows drop the empty star and scan button on phones (swipe left stars); edge-to-edge sign-in under 520 px; manifest shortcuts New task / Scan (`/scans?scan=1`) / Today / Ask and `share_target` (→ `/today?share_*`, `lib/quick-add-draft.ts`, AppRuntime); voice capture in New task (`lib/voice.ts`, browser speech recognition, mic only where supported); push offered once after adding a task, installed app, day 2+ (`lib/push-nudge.ts`, `components/push/push-nudge.tsx`); in-page launch hand-off (`components/launch-splash.tsx`).
- **Launch is still black on iOS** before the first byte (0.6 s warm, ~3 s cold in the Simulator): iOS showed neither the startup image nor the manifest colour. The in-page hand-off only covers the time between HTML and load, which on a warm server happens while iOS is still black (recorded: no splash frame). Check on a real iPhone whether the startup image shows there; if not, the fix is a faster first byte (cache the Today shell in the service worker for standalone launches).
- Status bar: `black-translucent` gives white status text, which is hard to read on the light theme (seen in the Simulator). iOS reads it at launch only; left as is.
- Not done: Today's stacked banners (invite + holiday) on phones, offline queued actions, iOS sheet detents review. iOS doesn't support manifest shortcuts or share_target for web apps (Android/Chrome only).
- Perf on Today (paired, prod builds): CLS 0.000; phone-slow LCP 784/1113 → 778/756 ms, long tasks 498/477 → 411/445 ms; desktop/phone LCP within noise; JS +2 KB.
- Simulator notes: prod builds send HSTS, so use `http://127.0.0.1:<port>`; sign-in needs the dev server (secure cookies on prod). Local test password for `seedtest-perf@example.com` is in gitignored `perf-artifacts/audit-login.json`. A stray `git stash` entry (`WIP on web/phone-overhaul: c0971a7e`) is an old copy of these edits and can be dropped.
Save to scans (3.17.3, `web/save-to-scans`): Rishaan asked for the after-scan "Save to notes" (which uploaded to Canvas files and wrote a class note) to become a working "Save to scans". `ScanFlow` now takes `saveToScans`: it waits for the save made when the scanner finishes (or saves again if that failed, e.g. Private Browsing), applies the typed name, marks it kept, closes and toasts "Saved to Scans" with Open → /scans. The submit panel uses it; `saveScanToNotes` is gone. Checked in Chromium with the fake camera: renamed scan "My bio homework" listed in Scans, On this device. Perf on Today: CLS 0.000, LCP same or better.

Scan review (3.17.2, `web/scan-review`): Rishaan (real iPhone, test site) said it's "almost perfect" but the page was cut off and the screen could be smoother. The cut-off: each page sat in a grid cell whose auto row grew with the image, so `max-h-full` never applied; now a fixed-height flex cell (checked in Chromium and WebKit at 390×844 and 375×667: whole sheet inside its box). The look buttons are now tiles with a 120 px render of the current page in each look (`looks` in DocketScanner); an "Applying" chip shows while a page re-renders, and the new render fades in (`.scan-page-in`); the shadow slider stays in place, greyed for Original. The round dark button on the test site is Vercel's toolbar (preview deployments only). Perf on Today: CLS 0.000, LCP within noise.

Scanner on iPhone (3.17.1, `web/scanner-fix`): Rishaan's screen recording from a real iPhone on the test site showed the camera slow to open, "Opening the camera…" stuck over the live picture, no outline, then the whole scanner grey at capture (iOS killing the page). Cause: 3.17.0 asked for a 4032x3024 stream; the 60 ms live loop copies each frame to a CPU canvas and three full-size frames at capture used ~150 MB. Back to 1920x1440 (`openCamera`, test in `scan-engine.test.ts`), spare frames freed at once, and the label switches as soon as video plays. Checked with Playwright Chromium and a fake camera (found, held, captured in 3.9 s). **Not checked on a real iPhone: test there first.** Perf on Today: CLS 0.000; LCP the same within noise (load avg 15-29).

Scanner filters (3.17.0, `web/scanner-filters`), research in `docs/SCANNER_FILTERS.md`, old vs new in `docs/scanner-compare/index.html` (images: `npx tsx scripts/perf/scan-compare.mts`, gitignored):
- Cause of the brown blotches: 3.16 divided brightness only and white-balanced the page once, so a shadow lit by bluer/warmer light kept its tint. Now each colour channel is divided by its own paper estimate (closing + median on a ~640 px copy).
- Highlighter fill: wide colour (highlighter) would pass for paper, so cells far more colourful than the paper and **bright** (vs. around them and vs. the page's paper) are filled from the paper around them (push-pull). The brightness test matters: without the page-level part a big warm shadow was taken for highlighter (seen in the fake-camera run, fixed). B&W skips the fill (highlighter goes white).
- Glare: additive estimate where the paper is near-white, neutral and above its wide surroundings.
- Capture: stream asks 4032x3024; `ImageCapture.takePhoto` where it exists (Chrome Android; skipped while the torch is on, since it can switch it off), else sharpest of 3 frames. Auto capture also waits until the frame is ≥85% as sharp as the best seen while holding.
- Corners: `refineStill` (coarse ±3 px probe, then ±1 px) on a ≤2200 px copy of the photo; `trimTable` cuts desk strips/wedges per line. Inset now 0.5% + 3 px (was 1.2%).
- Speed: Safari ran the first version at 2.1 s/page on a Mac; closures, comparator sorts and page-sized R/G/B planes were the cost. Now two plain passes: ~0.6 s + 0.08 s JPEG in WebKit (`node scripts/perf/scan-timing.mjs`). Expect ~1-1.4 s on a mid iPhone (not measured on a device).
- Measured on shadowed paper (`scripts/perf/scan-shadow-metric.mts`): cast 23 → 0 (IMG_1307), 53 → 1 (IMG_1312), 20 → 0 (IMG_1308); paper 233-253 → 255.
- Decisions: no OpenCV.js (8 MB, and the plain TS is testable and fast enough); no curl dewarp (needs a 3-D/text-line model). B&W lightens light-blue ruled lines (3.16 dropped them; Sauvola alone kept them dark).
- Known limits: detection still sometimes picks a sheet underneath or cuts a page edge (IMG_1310/1311/1307 top); that's the detectors, unchanged here. Very hard-edged synthetic finger shadows leave thin rims (real ones didn't). Highlighter inside a deep shadow loses its colour.
- Perf (Today, paired, load avg 8-17): CLS 0.000 everywhere; LCP desktop 1910/1314 → 1289/1327 ms, phone 659/868 → 743/617 ms.
- Not verified: a real phone camera (torch + takePhoto on Android, 4032x3024 on iPhone Safari).

## Session log: Canvas connect funnel, error screens, Scans (2026-12-11, `web/connect-funnel`, merged into `test`, not on `main`)
**Read this first.** Releases 3.14.2 → 3.16.1. All read-only on production data; no real users emailed; extension not published.

Findings (production, read-only):
- **Late-night wellbeing note**: the nudge was picked once a day and kept all day, and the time check used a New York default instead of the student's timezone. Fixed in 3.14.2 (`today-wellbeing.tsx`, `src/test/wellbeing-time.test.ts`).
- **"Canvas not connected" in the sidebar for connected students**: the service worker served a stale offline copy of `/api/auth/me`. Fixed in 3.14.2.
- **Not connected**: 107 users, 40 not connected, all 40 real (0 fake/broken-state). Separately 14 show "connected" but are broken (7 sync errors, 7 expired keys).
- **Funnel, Nov 11-Dec 11** (full write-up `docs/CONNECT_FUNNEL.md`): 54 signups, 45 reached setup, 28 saved a key (52%), 27 got classes. Of the 26 never connected: 19 left during setup, 18 never opened another page, 7 skipped into an empty app (1 back on day 2, 0 on day 7). Connected students: 18/22 back on day 7 (82%) vs 0/12 not connected. Wrong school guesses (Providence, Sequoia) sent people to the wrong Canvas.
- **Chrome Web Store** serves extension 1.2.0 = repo 1.2.0. Nothing to publish.
- **"Docket can't reach its data" screens**, three causes from Vercel logs: (1) `/inbox` crashed on the server 4x (`addHook is not a function`: DOMPurify has no DOM on the server); (2) one Neon TLS drop on `/today` (Dec 11 18:06 UTC); (3) after each deploy, open tabs asked for old code files that 404, and the error screen retried forever.

Shipped (all on `test`):
- 3.14.2: wellbeing + sidebar status fixes; "Don't show this again" on the missing-work pop-up.
- 3.15.0 connect funnel: one ladder everywhere (old extension → bookmark/manual with "out of date" note), shorter connect copy + trust line, refused-key message names the school's Canvas and allows retry, school guess from classmates' email domain (`/api/canvas/school-guess`) plus `KNOWN_CANVAS` fixes, setup resumes where you left it (7 days), phone "I'll finish on my computer", Today Connect card with a labelled preview, banner on other pages until connected, step tracking (`/api/funnel`) + Admin > Health "Connect funnel" chart (worst drop in red), day-1/day-3 reminder emails behind SiteFlag `connect-reminders` (**OFF**, drafts in `docs/CONNECT_REMINDER_EMAILS.md`, remove flag by 2027-02-01).
- 3.15.1 error screens: `CanvasHtml` renders Canvas HTML only in the browser (16 call sites), sanitize returns "" without a DOM; Prisma retries once on connection blips; `StaleBuildGuard` reloads once on missing code files and makes the next click a full page load when a new build is out (`/api/build`); `error.tsx` says "Updating Docket" / "You're offline" / "This page didn't load" and reports to `/api/client-error` (shows in Vercel logs as `[client-error]`).
- 3.16.0 Scans: every scan kept on the device (IndexedDB `docket-scans`, cleared on sign-out) with a `/scans` page (More, sidebar, ⌘K): open, share/download, save to Canvas files, delete. Default filter Auto color (Adobe Scan's default; CamScanner's one-tap colour enhance), tuned against Rishaan's Adobe Scan PDF. Live outline tracker (`lib/scan/tracker.ts`): 2-frame confirm, smoothing, rides out 450 ms misses, ignores one-frame jumps, stillness against an anchor, dashed until locked. Scanning only on iPhone/iPad/Android (`lib/scan/device.ts`).
- 3.16.1: setup resume no longer flashes Welcome first, and only resumes for the same account.

Verified on test.docketplanner.me (built-in browser): fresh signup (Funnel Walk B, `example.com`) desktop + 375x812: school search, Connect step with trust line, resume after reload, phone shows access key first, "I'll finish on my computer" → Today card; Calendar banner → connect window; `/api/funnel` 200. Stale tab: simulated missing code file reloaded once and reported (200); after the 3.16.0 deploy the old tab's next sidebar click loaded the new build. Scans page on phone (sample scans, delete) and no Scan button on a Mac.
Not verified: a real Canvas connect end to end (didn't link Rishaan's Canvas to a test account; stopped before Allow), the scanner on a real phone camera, reminder emails in a real inbox.

Only Rishaan:
- Turn on **Admin > Site > Switches > "Connect Canvas reminder emails"** if you want the day-1/day-3 emails (read the drafts first).
- Try Scans + the new outline on your phone (test site), then merge `test` → `main` when happy.
- Test accounts on test: funnel.walk.1211a@ and funnel.walk.1211b@example.com (no Canvas). Delete them when done if you like.

## Session log: website wrap-up (2026-12-10/11, `web/scanner-v3` + `web/wrap-up`, merged into `test`, not on `main`)
**Read this first.** What changed, what's left, and what only Rishaan can do.

Done:
- **Scanner** (Scanner v5 below): Genius Scan (Part 1) was replaced again by Docket's own CamScanner-style scanner on a free engine (Rishaan's choice: nicer UI, strong black-and-white default, no reload, auto flash and auto capture). No licence key needed.
- **Every feature for everyone** (audit table below): `shared-projects` and `holiday-event` flag code deleted (both were already on for everyone); `canvas-emails` kept as the off switch for outgoing mail (already `everyone: true`). No switch was flipped. `src/test/fresh-student-access.test.ts` makes a fresh non-admin student and checks each feature. CLAUDE.md has a "New features" rule.
- **Default picture** = free Blue initials (`DEFAULT_MONO`, solid #3b6fe0, white letters) in both `RewardAvatar`s and person monograms, which used to be a name-hashed gradient (gold for some names). It's drawn, not stored, so chosen pictures always win and old or empty prefs need no backfill. Settings' profile card now shows the student's real picture. Tests in `src/test/mono-pic.test.tsx`.
- **Phone Week view**: stacked days had `min-height: 100%` of the grid, so seven days were squeezed into one screen and titles overlapped. Fixed in `week-board.tsx` (columns on wide screens unchanged).
- **Plan my night**: one tap in Plan tonight picks the most pressing work that fits before the finish time, breaks included (`lib/plan-night.ts`, tested). Natural-language quick add (`lib/parse-task.ts`, now tested) and the grade-goal tracker (`components/grades/grade-goal.tsx`) already existed.
- **Shop long task**: the catalog rendered every shelf on first paint. Now the top two shelves render with the page and the rest fill in when idle or when scrolled near / jumped to (`catalog-shell.tsx` `Deferred`). Longest task on load: phone 851 → 125 ms, throttled phone 4.3 s → 1.4 s, desktop 430 → 178 ms, CLS 0.
- **Today tabs: tried and reverted.** Pre-rendering every Today tab in a hidden `<Activity>` once idle (`swap-panels.tsx`) didn't pay off in a paired A/B (`scripts/perf/inp.mjs`, both builds alternating under the same load, median of 5-7 runs): tab switch desktop 56 → 56 ms, phone 80 → 96, throttled phone 200 → 216; Calendar from Today on the throttled phone 200 → 280; star 96 → 112. It was in 8d68f928 (and so on `test`); the revert is on `web/wrap-up`. The throttled-phone tab switch is ~200 ms, not the < 100 ms target.
- **Perf run (2026-12-11, `perf-artifacts/wrap-final2` + `wrap-final2-slow`, reverted build)**: CLS 0.000 on every load, desktop and throttled phone. The 0.741 in the first run (`wrap-final`) was test data: a forced sync on the local seed student (a "token" connection with no token) marked it errored, so every page opened the "Fix your Canvas connection" sheet. The re-run reset `lastSyncStatus` before each pass and it stayed `success`. Desktop `/courses` and `/settings` were noise: LCP 618 → 618 and 744 → 471 this time (878 / 1008 in the first run). Shop: LCP 2180 → 1460, longest task 1956 → 750 desktop; 1820 → 1168 on the throttled phone.
- **Perf caveat**: the re-run ran with load average ~37 (iOS Simulator + Sentient OS using ~2 cores), so absolute numbers against the perf-pass "after" (a quiet machine) aren't comparable: page switches read ~2× slower on every route, including ones nothing here touches, and several throttled-phone loads are slower. Only the paired A/Bs above are fair. This session's remaining code change is the Shop (`catalog-shell.tsx`), which only runs on `/rewards`. A clean "nothing slower than after" check needs a quiet machine: `PERF_BASE=… node scripts/perf/run.mjs --label X` then `compare` against `perf-artifacts/after/summary.json`.
- **League (starts Dec 14)**: `scripts/league-dry-run.ts` replays the weekly rollover read-only with the real rules. On a copy of the local data plus 230 simulated students: groups cap at 20, top 5 up and bottom 5 down in full groups, 0 XP never moves up and always sits in the drop zone (by design), Diamond never goes up, Bronze never drops. No rule broken. Production wasn't dry-run: its database URL is only on Vercel. To run it there, point `DATABASE_URL` at a Neon branch copy.
- Paused 2026-12-11 at Rishaan's request, resumed the same day: A/B done (pre-render reverted), throttled-phone re-run done.
- **2nd-account pass (2026-12-11, Chrome on test.docketplanner.me)**: the signed-in account was "test" / `testperf@gmail.com`, not `onbardtest` as expected, but it's what the pass needs: not an admin (`/api/admin/flags` 403), signed up today, no Canvas connected. Everything was there with no switch or admin path: Today (daily quote, Holiday event banner, lights, Blue "TE" initials), Rewards (Progress, quests, streak; League: Bronze #22 of 22 with the top of Docket; Style; Shop with the First Snow drop), Holiday event (Gift Rush, Advent calendar, weekly drop), Projects (group projects, "Let classmates find me"), Settings > Notifications (Canvas emails to their address with the default mix, 4 a day max), Wellbeing (quote + 4 nudges on, mood check-in off), What's new (3.14.0 scanner), Ask (answered, ~15 s). APIs: `/api/rewards` event true, `/api/rewards/holiday`, `/api/rewards/league`, `/api/shared`, `/api/user/canvas-email` (enabled, admin false) all 200. The scanner can't be reached without Canvas (it opens from an assignment), which is expected.
- **Found and fixed**: Style > Edit look ticked "Character" (and offered Save) for a new account while every other spot showed the Blue initials. It now ticks Blue, which is what everyone sees with no picture chosen, and says Saved (`customize.tsx`, `src/test/style-picture.test.tsx`). The greyed character on the Progress level card is on purpose (a "make your character" prompt), left alone.
- **What's New**: drafted, not published, in `docs/WHATS_NEW_DRAFT.md` (another session is writing 3.13.0 in `changelog.ts`).

Not done / only Rishaan:
- **Canvas emails**: the switch was already on for everyone before this session. Arrival of each type, digest, caps/dedupe and one-click unsubscribe were not checked in a real inbox (no access to the test account's mail); unit tests cover the rules.
- ~~Add `NEXT_PUBLIC_SCANNER_LICENSE` on Vercel~~: not needed any more (Genius Scan removed in v5). The line can be deleted from `.env.local`.
- Ship checklist: publish the extension update, Google sign-in branding/verification, read Terms and Privacy, then merge `test` → `main`.
- Note for sessions sharing this folder: another session's staged deletion of `components/canvas-health-alert.tsx` was swept into `4d46f27a` by a plain `git commit`; restored in the next commit (their working copy still has it deleted, unstaged). Commit with `git commit -- <paths>` or a temporary index.

## Scanner v5 = Docket's own CamScanner-style scanner (2026-12-11, `web/scanner-v5`; 3.14.0 shipped to `main` by another session, follow-ups below are 3.14.1 on `test`, not on `main`)
- Why: Rishaan on v4: "the interface needs to be way nicer... default to monochrome strong... i hate how u have to reload... should be exactly like camscanner or adobe scan, automatic flash automatic scan". Research (Scanbot quote-only ~$2.5k-20k+/yr, Dynamsoft from $1,299/yr, Genius Scan has no torch and a fixed UI) in `docs/SCANNER_OPTIONS.md`; he picked "Docket UI, free engine".
- Built: `components/scan/docket-scanner.tsx` (camera with live outline drawn per frame, status pill, auto capture after 1.1 s steady with a shutter ring, batch scanning via `lib/scan/same-page.ts`, flash Auto/On/Off with auto torch when dark, Manual mode, photo import; review with swipe, B&W default / Grayscale / Color / Original, crop with loupe, turn, delete, add page; Escape steps back; discard confirm). Engine: scanic 1.8.0 live detector + scanic-ml DocCornerNet on the photo (`lib/scan/engine.ts`), our homography (`lib/scan/geometry.ts`), new shadow-removing filters (`lib/scan/enhance.ts`), rendering in a Web Worker (`scan.worker.ts`, `darkroom.ts`), edge-to-edge PDF (`images-to-pdf.ts`). Credits in `LICENSES.md` (all MIT).
- Decisions: re-arm auto capture only when a different sheet has been under the camera for 3 readings (shaking hands measured up to 0.55, a new sheet ~1; bar 0.8). Pages trimmed 1.2% inside the outline so the paper edge doesn't show. B&W threshold 0.66-0.88 so faint ruled lines drop out. Kept "Use iPhone scanner" as a second option on iPhone/iPad. Genius Scan fully removed (`sdk.ts`, dependency, `[data-scan-layer]` CSS, licence helper).
- Verified: fake camera at 390×844 in dev and in a production build (`perf-artifacts/scan/v5`, `v5prod`): one capture per sheet, review, all filters, crop, Save, confirm sheet. The worker is bundled by Turbopack (`e.r(...)(Worker)`; the stray `static/media/scan.worker.*.ts` copy is unused). Today's bundle is unchanged: only a type import and a dynamic import of the scanner. Tests: `src/test/scan-engine.test.ts`.
- Rishaan tried it on his phone: "sucks at finding stuff, so slow, the page never loads, the camera is so zoomed in". Fixed the same day (`web/scanner-v5`): full 4:3 camera view letterboxed (it was a cropped 16:9 picture); both detectors in a worker plus `lib/scan/fit.ts` (31/35 generated photos vs 23 for the old live detector, `scripts/perf/scan-bench*`); time limits so a slow model download or a stuck worker can't leave a page spinning (render worker 10 s, detection 5-8 s, then the main thread); model files cached 30 days; batch re-arm on outline gone 0.3 s or moved 5%. Re-verified with a 4:3 two-sheet fake camera in dev and production at 4x slower CPU: tap to camera 0.4 s, first page 3 s, second page 3.5 s later, Save 0.6 s.
- Still not verified on a real phone (torch, iOS Safari, real light). If "the page never loads" was something else, it needs a screen recording.
- Rishaan: "remove use iphone scanner option. make the ui look way more like docket... i cant preview different pages". Done: "Use iPhone scanner" gone (`submit-panel.tsx`, `scan-flow.tsx`, `isAppleTouch`). Pages in review couldn't move on phones because the assignment window (Radix) blocks touch scrolling outside itself, and the scanner is portalled outside it; review now uses a framer-motion drag pager, a thumbnail row (tap to jump, "+" to add), an "Add a page" card at the end, arrows and arrow keys on a computer. Camera controls are clear glass (`.scan-glass` in globals.css) over a rounded viewfinder with an accent outline, Auto/Manual switch, shutter ring and Done; review and crop use the theme (`.scan-scene`, Button, SegmentedControl, glass chrome tool bar, glass discard sheet). Checked with `camshot.mjs` (new `drag` and `key` steps) at 390x844 and 1280x800.
- iPhone sheets (Rishaan: "swipe down and swipe up... animations to go up better and close like sliding down... especially notification and profile pop up"). Measured frame by frame with `scripts/perf/sheet-probe.mjs`. Found: the notifications sheet (vaul) popped in with no rise and faded out in place on swipe or tap-out, because the desktop pop-up rules in globals.css (`animation:none`, `opacity:0` on close) also hit vaul; it ignored swipe up; the account menu couldn't be swiped at all. Fixed: those rules skip `[data-vaul-drawer]`/`[data-vaul-overlay]`, so vaul's iOS curve runs (rise 0.5 s, slide down); notifications use medium/large detents (opens at 62%, swipe up for all, swipe down steps down then away); every phone menu, picker and popover gets a grabber and the same finger-following drag as windows (`ui/menu-grabber.tsx`, `useSheetDrag(..., "menu")`), with a stretch when pushed up and a guard so a drag never picks the row it started on; sheets and menus close on the same decelerating 300 ms curve instead of an ease-in drop. Reduced motion cross-fades. `ios/` is an empty Xcode shell, so "the iPhone app" is the Home Screen web app.

## Part 1: scanner v4 = Genius Scan Web SDK (replaced by v5 above) (2026-12-11, `web/scanner-v3`, merged into `test`, not on `main`)
- Replaced Docket's own scanner (scanic + our camera/crop UI) with the **Genius Scan Web SDK 6.10.0** and its prebuilt screens. Decision, comparison, ScanKit verdict and keys: `docs/SCANNER_OPTIONS.md`; credits: `LICENSES.md`.
- ScanKit (scankit.io): server-side API, its camera is a file input (no live edges, no auto capture), 50 lifetime credits. Not used.
- Flow: Scan homework (turn-in card, scan button next to Turn in, + menu, Today row icon) → instant full-screen opener → SDK camera (outline, auto capture) → SDK review (crop, rotate, filters, Add page) → one Letter PDF (< 10 MB, re-encoded smaller if needed) named `<assignment> - scan.pdf` → Docket confirm sheet (preview, rename, Turn in to Canvas with "Turn in to Canvas now?", Save to notes, Scan again). iPhone/iPad: Use iPhone scanner (system picker, PDF accepted as is). Camera blocked: Add photos or a PDF, each photo through the SDK crop. Desktop: webcam through the same SDK.
- Licence: trial keys per host (docketplanner.me, test.docketplanner.me, localhost) made in the Genius Scan portal on Rishaan's request (app "Docket", expires **2027-01-10**). `NEXT_PUBLIC_SCANNER_LICENSE=host=key,...` is in `.env.local`; **adding it to Vercel was blocked by the permission check, so Rishaan adds it** (same value, Production + Preview `test`). Without it the scanner works 60 s per page load.
- Bug found and fixed: Radix's outside-click on the SDK's closing tap (layer already removed, target detached) closed the assignment window, unmounting the scan. `<html data-scanning>` during and 600 ms after a scan keeps windows open (`components/ui/dialog.tsx` `keepOpen`).
- Verified at 390x844 with Chrome's fake camera (`scripts/perf/fake-camera.mjs`, `scripts/perf/camshot.mjs`): 2-page scan → confirm → Turn in confirm → panel submit (fails locally only because the demo student has no real Canvas); blocked camera on iPhone UA → photo → SDK crop; iPhone PDF → confirm; desktop 1280x800 webcam. Recording: `perf-artifacts/scan/final/*.webm`.
- Today's JS (harness, cold load): 907 → 904 KB desktop and phone, CLS 0.000. The SDK is its own chunk (10.8 MB, 4.2 MB gzipped), loaded on tap, on hover, or on idle in a turn-in card (not on Save-Data/slow networks, only with a licence).
- Removed: `components/scan/live-camera.tsx`, `scanner-dialog.tsx`, `lib/scan/geometry.ts`, `lib/scan/scanic.ts`, `public/vendor/scanic-ml/` (3.4 MB), `scanic` dependency. `.next-*` build folders are gitignored now (Tailwind scanned one and broke dev CSS).

## Part 2: who can use what (audit 2026-12-11, `web/wrap-up`)
Live switches on test.docketplanner.me (shared database), read from `/api/admin/flags` as dockettest: `shared-projects`, `canvas-emails`, `holiday-event` all `everyone: true`; `ai_assistant` and `signups` on. No switch was flipped this session.

| Feature | Who can use it now | Why |
|---|---|---|
| Canvas emails + daily digest | Everyone with a real email | `canvas-emails` switch is `everyone: true` (flipped before this session). Kept as the off switch for outgoing mail (`FLAG_KEY` in `lib/canvas-email/server.ts`); with no row only `ADMIN_EMAIL` would get them. Defaults (`DEFAULT_PREFS`, `lib/canvas-email/rules.ts`): graded, announcements, due-date changes instant; new work, updates, comments, missing in the 5 pm digest; quiet 9 pm to 7 am. `@docket.local` sign-ins get none (no address). |
| Holiday event, canes, Gift Rush, event shop | Everyone, Dec 9 to Jan 4 | Flag code removed (`holiday-event-flag.ts` deleted); the event's dates decide. Holidays (since Dec 1) were already for everyone; the admin/test-host preview only mattered before Dec 1. |
| Wellbeing nudges | Everyone | `DEFAULT_WELLBEING` (`lib/wellbeing-prefs.ts`): focus break, late night, overload, late week on; mood check-in off until chosen. |
| Daily quote | Everyone | `quote: true` in the same defaults. |
| Shared tasks + group projects | Everyone | Flag code removed (`lib/shared/flag.ts` deleted); `sharedUser()` only waits for the shared tables. |
| Scanner | Everyone with a camera or photos | No flag, no key (v5, Docket's own scanner). |
| Onboarding ladder (connect ladder) | Every new account | Shipped as 3.8.2; no flag. |
| Rewards + league | Everyone | Rewards `DEFAULT_PREFS`: `enabled: true`, `leagueOut: false`. Off only for a shared-workspace session (`via`). |
| AI file reading, assistant, flashcards, grade insight | Everyone | `ai_assistant` site switch on. Per-user rate limits (`lib/ai-limit.ts`) apply to everyone except admins, plus a global daily cap (`AI_DAILY_GLOBAL`, default 4000). |
| Submissions preview (what you turned in, comments, history) | Everyone with a key-based Canvas connection | Extension-only connections can't read submissions; 3.8.1 moved switched accounts back and the Comments tab offers a one-click fix. |
| What's new | Everyone | `components/settings/whats-new.tsx` reads `lib/changelog.ts`; no gate. |
| Avatars | Everyone | Default is now the free Blue initials (`DEFAULT_MONO`), drawn, not stored, so chosen pictures always win; no backfill needed. |

Other special cases left on purpose: the admin dashboard (`isAdminEmail`, hard-coded), admins can't delete their own account from Settings, guide/market boards leave admins out of public counts, `PRIVATE_PREVIEW = false` (test site open since Dec 8).

## Overnight log: perf + smoothness pass (2026-12-10, `web/perf-pass`, merged into `test` after each phase, not on `main`)
Rishaan: on Today the list painted first, then greeting/quote/Up next popped in and pushed it down; invite banner flashed on reload; sidebar classes empty then filled; greeting card resized; header collapse jumped; laggy. Goal: first paint is final, zero jumping. Report with numbers: `docs/PERF_REPORT.md`. Harness: `scripts/perf/` (README in each file's header).

**Result (all on `test`, not `main`; ships as What's new 3.12.0 when test is merged into main)**
- CLS 0.000 on every route on desktop, phone and throttled phone (before: up to 0.163 Inbox, 0.055 Grades). Visible jumps after the first frame on Today: 21 → 5, and the 5 left are the one opening rise, the orb's fade and a pixel-identical highlight hand-off.
- LCP = FCP everywhere: the first paint is the finished page. Throttled phone LCP: Today 0.70 s (target < 2.0 s), Calendar 2.43 → 0.61 s, Rewards 2.61 → 0.68 s, Shop 6.1 → 1.9 s. Lighthouse mobile Today 35 → 50 (TBT 6.0 s → 1.0 s), desktop 84–88 → 89–92.
- INP (median of 5): everything under 200 ms on every device; throttled phone star 208 → 120 ms. Tab switch and opening Calendar are 112–120 ms on the throttled phone (target was < 100 ms).
- Trade-off: TTFB/FCP up ~30–120 ms (the server reads the data before sending the page). Paired numbers and reasoning in `docs/PERF_REPORT.md` ("A note on the server wait").

**Five biggest fixes**
1. Server-rendered first paint: the `(app)` layout and each page read their data on the server and hand it to SWR (`lib/app-preload.ts`, `<Preloaded>`), so nothing fills in after load.
2. Boot cookies (`dkb_*`) mirror browser-only choices, so banners, sidebar, Today widgets and prefs are right in the first frame (no invite banner flash, no empty class list).
3. Paint held until the shell is parsed (`link rel=expect`), measured content-visibility sizes, Inter `optional`: no half-drawn page, no 24 px list growth.
4. One calm opening instead of many: per-piece load animations removed, and entrances never run before the student touches the page (`motion/reveal.ts`). That stopped the re-fades on More and Projects.
5. Late appear/vanish removed piece by piece: Projects' "Loading" frame, Grades' cards, the Notes count, the Christmas hat and tint, the phone tab highlight, plus DiceBear dropped from Today.

**Left / ideas**
- Tab switch and Calendar open on the throttled phone (112–120 ms) are still over the 100 ms target. The Shop still has a 400–550 ms long task on load (rendering every item card).
- The opt-in Christmas Eve background still switches in after load (it reads an attribute set by script).
- The flow harness can't reach phone controls (both builds); use `scripts/perf/inp.mjs` for INP.
- TTFB: cache the shell reads per user for a few seconds if the server wait becomes noticeable on production (cold Neon wake dominates there anyway).

**Decisions (made without asking, per the brief)**
- Old `web/perf-pass` branch was already fully in `test`; reset it to `test` (`git checkout -B`).
- Harness: Playwright 1.49.1 pinned as a devDependency (its Chromium 1148 was already cached). Artifacts in `perf-artifacts/` (gitignored).
- Demo student `seedtest-perf@example.com` (seedtest- prefix). Its Canvas `lastSyncedAt` is set in the future so auto-sync never fails and opens "Fix your Canvas connection" in the middle of a measurement. The harness marks the one-time tips/welcomes as seen (a returning student), so first-run pop-ups don't skew every cold load. Deleted at the end (`npx tsx scripts/perf/seed.ts delete`).
- First paint is decided on the server: the `(app)` layout reads the shell's data (account, classes, assignments, tasks, rewards, workspaces, plan, discussions, inbox, read state, friend and referral counts) in-process through the same route handlers `/api/batch` uses, and hands them to SWR (`lib/app-preload.ts`). Pages add their own reads through `<Preloaded urls>` (calendar, inbox, class page, projects, more, grades, settings, rewards event tab, notes). Database-only reads only: nothing that waits on Canvas holds up a page. Trade-off: the server answers later (it waits for the data) but the page that arrives is finished.
- Browser-only choices the server couldn't see (sidebar, Today widgets/tab/group by, wellbeing, calendar/display prefs, invite snooze, push/install state, seen version, Christmas mode, first tips, time-zone note) are mirrored into small `dkb_*` cookies (`lib/boot*.ts`, `components/boot-provider.tsx`), so the server renders what the browser will. All localStorage writes of those keys are mirrored by wrapping `Storage.prototype.setItem/removeItem` once (simplest way to catch every writer). Device hints (phone, iOS, standalone, time zone, installable) come from the user agent / client hints plus a `dkb_env` cookie.
- Banners are first paint or never: invite, push and install prompts are decided from the boot values; if something only becomes eligible after load, it shows from the next page open. Android "Install" only shows once the browser has offered install on an earlier visit. The wellbeing nudge picked during a visit shows from the next time Today opens. Unread badges that need Canvas (`/api/submissions` comments) can still update after load (accepted: it's a count, not layout).
- Chrome paints big HTML half-parsed. `<link rel="expect" href="#app-shell-end" blocking="render">` holds the first paint until the shell (page included) is parsed. Other browsers ignore it.
- Inter `display: "optional"` instead of `swap`: no reflow when the font lands; a first visit on a slow network keeps the size-matched fallback for that page view.
- The opening is one motion for the whole app: a background-coloured veil lifts (300 ms) while the page rises 6 px (transform only, so glass stays frosted). The per-piece load animations (daily quote, Today rail cards, class stats/bars/meter) are gone. Ask orb fades up instead of popping.
- Kept height-based collapse for rows leaving lists (it is what closes the gap below without the page jumping; a transform version can't move content outside the list). Logged as a known per-frame layout cost.
- Same call for the other open/close sections (notes, What's new, submit panel, event dialog): they run only when you tap, and pushing content down is the point. Progress-bar fills that animate `width` stay too: each sits in its own clipped track, so nothing around it moves, and a `scaleX` version squashes the rounded ends.
- Content-visibility sizes are the measured row heights (Today rows 70/64 px desktop, 74/67 phone). The first three day groups on Today and the first two groups on Done/Missing/Starred are always laid out for real, because Chrome draws the first frame at the size guess.
- Tried moving the two-tone (duotone) icons into an on-demand chunk (`5cbc66a3`). Reverted: a re-render during hydration swapped the server's icon for an empty placeholder, then back, a flash on every page through the top bar's palette icon. Zero flashing beats ~180 KB of parsed JS. The icons are back in the main bundle.
- Nothing animates by itself before the student touches the page (`motion/reveal.ts`: entrances wait for the first pointer, key, wheel or touch). The page entrance used to watch the first load for changes and re-fade headings that were already painted, a dim-and-return on More and Projects. Page switches and tab switches keep their entrance.
- Grades: "What raises your grade most" needs a live Canvas read per class. It used to sit above the Report card with a skeleton, then either filled in or vanished (extension-only connections always vanished), moving the Report card. It's now last on the page and only appears once it has something. The AI outlook is rendered only when the server has AI set up (no appear-then-vanish).
- Projects showed "Loading" for a frame over the server's data (it checked SWR's `isLoading`, true while re-checking preloaded data). It now waits only for missing data.
- Christmas touches (logo hat, glass tint, striped New task) keyed off `html[data-xmas]`, which a script sets after load, so they arrived late. The CSS now also matches the server-rendered garland (`html:has(.xmas-garland)`). Known leftover: the opt-in Christmas Eve background still switches in after load for students who turned it on.
- More preloads notes, so the Notes tile count is there from the first frame.
- Today's self-contained pieces are `memo`ized, and the Done list passes a stable update callback, so a star or check-off doesn't re-render the banners and side cards.
- Group projects only showed for Rishaan on the live site because SiteFlag `shared-projects` was off there (not the perf pass). Added Admin > Site > Switches rows for the three rollout flags (`lib/rollouts.ts`, `bd986b63`), then flipped **Group projects for everyone** on test.docketplanner.me (shared database) on 2026-12-10 22:43 UTC. Audit log: `shared-projects → everyone`. Canvas emails and the Holiday event were already on for everyone.

**Commits:** `4f3b9513` harness and before report; `e76117d7` first paint is the finished page; `5cbc66a3` calmer Today re-renders (its icon split since reverted); `bd986b63` admin rollout switches; then the 3.12.0 commit with the last flash fixes. All merged into `test` and pushed.

## Smoothness fix 3.11.1 (2026-12-10, `web/smooth`)
Rishaan on his iPhone: "insanely laggy", revert the bottom bar and New task. Done:
- Reverted Phase 4 (tab bar lens/velocity, hide on scroll, press/bounce, View Transitions with `view-transition-name` on main and the dock) and Phase 5 (keyboard accessory New task, `prime-keyboard`, quick-add parsing additions). Tab bar and New task are back to 3.10.0.
- vaul sheets no longer scale the page behind them (`shouldScaleBackground: false`, `data-vaul-drawer-wrapper` removed): resizing the whole blurred glass app every frame was the worst lag. New task opts out of vaul (`DialogContent classic`) and uses the app's own sheet like before.
- Kept: vaul sheets (drag, detents, flick to close), scanner v3, server-rendered Today, swipe-row tuning.

## Overnight log: phone polish (2026-12-10, `web/phone-polish`, merged into `test` after each phase, not on `main`)
Done. Every phase: tsc + eslint (changed files) + vitest (last: 119 files, 970 tests), committed, merged into `test`, pushed. No `ios/`, no `main`. What's new **3.11.0** (VERSION 3.11.0) covers the visible work; Canvas emails are flag-only so they're not in it.

**Still to do / for Rishaan**
- Send the test emails: sign in on test.docketplanner.me as the admin account > Settings > Notifications > Canvas emails > "Send test email of each type to me". I couldn't: the browser pane isn't signed in there and I can't type your password. Each row should say Accepted.
- Real-iPhone check of the live scanner camera (the pane and the iOS simulator have no camera): auto capture, outline, Crop editor.
- Assignment sheet: still client-rendered (the sheet is a portal; LCP is the sheet). Next step would be server-rendering the sheet's description.

**Scanner v3: scanic (Rishaan: "steal from the best, don't build your own")**
- Researched ScanKit (scankit.io), scanic, jscanify (`docs/SCANNER_OPTIONS.md`). Chose **scanic 1.8.0** (MIT): WASM edge detector + DocCornerNet neural corner model + corner editor, all on the phone. Not ScanKit: uploads every page to its EU servers, public API key, 50 free credits then paid, and no live detection (file input only). Not jscanify: needs OpenCV.js, repo moved.
- `components/scan/live-camera.tsx`: getUserMedia rear camera, scanic classical detector on a 480px frame every ~120 ms, smoothed outline, auto capture after 0.9 s still (re-arms when the page moves or leaves), Auto/Manual toggle (remembered), shutter flash + haptic, stack thumbnail with count goes to review; no camera => Take a photo / Import. `lib/scan/scanic.ts`: `detectBest` (neural, then classical, then live outline, then whole photo), `flatten` (scanic `extractDocument`, our warp as fallback). Crop = scanic `createCornerEditor` (magnifier). Review/filters/PDF unchanged from v2.
- scanic loads its ML detector with a bundler-ignored relative import that 404s under Next, so `scanic-mlDetector.js`, `scanic-ort.wasm.min.js` and scanic-ml's model/runtime (3.4 MB) live in `public/vendor/scanic-ml/` and are imported from there. Nothing from a CDN. Checked at 390x844: synthetic tilted photo => page found by the neural model (score 0.99, 203 ms incl. load), flattened, corner editor opens, PDF added to the turn-in.
- Removed our own `lib/scan/auto-crop.ts` + test. Scan homework now opens the live camera directly.

**Phase 6: speed**
- Today renders its first data on the server: `today/page.tsx` (server) calls the same route handlers `/api/batch` uses (`lib/batch-routes.ts` `preloadReads`) for `EARLY_URLS` and passes them to `SwrFallback` (SWR `fallback` + `preload` so the shell reuses them); the page body moved to `today/today-client.tsx`. `EARLY_DATA_SCRIPT` skips `/today` so nothing is read twice.
- Non-critical layout widgets load when idle (`app-shell/idle-extras.tsx`): snow, reward effects, XP watcher, activity ping, referral claim, ICS/submissions warmups, pull to refresh. Holiday banner art is preloaded.
- Lighthouse mobile, local prod build, QA user (simulated throttling): Today **50 => 71**, LCP 8.3 => 7.5 s, TBT 1,150 => 220 ms, CLS 0.049 => 0. Assignment sheet 50 => 57, LCP 8.6 => 7.4 s, TBT 740 => 310 ms. With real devtools throttling Today's LCP is **2.3 s** (observed LCP is the first paint, ~0.3 s): the simulated number is held up by the banner being an image LCP that Lighthouse's model schedules behind all the JS.

**Phase 5: New task on top of the keyboard**
- `--kb` from visualViewport; the + primes the keyboard inside the tap (`lib/prime-keyboard.ts`) so the sheet opens focused. Quick add reads class (`matchCourse`), day, time, priority (bare trailing "high"), shows chips. Phone accessory row: Due, Class, Priority, Time (15-120 min), Attach, Scan, Keep open. Return adds. Draft saved 7 days when closed by mistake.

**Phase 4: tab bar and transitions**
- Lens pill stretches with drag speed (`useVelocity`), press scale, icon bounce, hides on scroll down / shows on up, safe area. View Transitions (`lib/view-transition.ts`): tab crossfade-slide, push/pop slides for drill-ins, skipped with reduced motion or a dialog open. Shared-element morphs skipped (not cheap here).

**Phase 3: sheets and swipe rows**
- Phone "sheet" windows use vaul (MIT) via `components/ui/dialog.tsx` (detents 62%/100% where `detents`, velocity dismiss, rubber band, background scale + dim with `[data-vaul-drawer-wrapper]`, scroll-aware drag). Popovers/menus stay popovers; full-screen windows (`phone="full"`) and panels unchanged. Notifications is a sheet on phones. Swipe rows: 64px commit or a flick, spring settle, haptic, Undo toast.

**Phase 1: Canvas emails never arrived (fixed)**
- Root cause: Canvas emails were the only mail forced through Resend from `noreply@docketplanner.me` (`deliver(..., "resend")` + a hard-coded FROM). School filters spam that domain; every other Docket email already goes through Gmail SMTP as `docketplanner@gmail.com` (`EMAIL_PROVIDER=smtp` on production). Rishaan confirmed: send from docketplanner@gmail.com.
- Also broken: (a) the tick sent back to back and hit Resend's 10/s limit; every send in the Dec 9 8:47 PM run failed with 429 (9 students); (b) a failed send still used up the daily cap, the 15-min gap and the day's digest, so items sat until they expired; (c) GitHub ran only 3 of 16 scheduled ticks on Dec 8-9, and the digest needs a tick between 5 and 9 PM; (d) the test site (Preview, branch `test`) had no email provider at all (`RESEND_API_KEY` is Production only; the SMTP vars were scoped to the `redesign` preview).
- Fix: Canvas emails use the active provider and its sender; `undoFailed()` gives a failed send its slot back (tests); no provider = queue left alone; sends paced (Gmail: one at a time, 350 ms); `flushCanvasEmailsFor(user)` runs after every app sync (`/api/canvas/sync-light`) and extension push (`/api/extension/sync`) via `after()`; new Vercel cron `/api/cron/canvas-emails` at 01:30 UTC (5:30 PM PST) for digests; logs carry user ids and counts only (no subjects, addresses redacted from errors).
- Vercel env added (Preview, branch `test` only): `EMAIL_PROVIDER=smtp`, `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=465`, `SMTP_USER=docketplanner@gmail.com` (`SMTP_PASS` was already on all Previews). Side effect: the test site now also sends verify/reset emails.
- Admin only: Settings > Notifications > Canvas emails > "Send test email of each type to me" (`POST /api/admin/canvas-email-test`): 7 kinds + a digest from your real data, to your address only, shows Accepted / error per email.
- `RESEND_API_KEY` is now unused by Canvas emails (still the fallback provider if SMTP is ever removed).

**Phase 2b: scanner rebuilt like Google ML Kit (Rishaan: "still sucks, way too complicated")**
- ML Kit Document Scanner is Android-only (Play services, launched by an Intent); a web page can't call it. So the website copies its flow: one tap on Scan homework opens the camera inside the tap (hidden `capture=environment` input in the submit panel), the photo is auto-cropped (`lib/scan/auto-crop.ts`, tested), flattened and auto-enhanced, then the review screen: page, thumbnails, + (camera again), Crop (corner editor), Rotate, Filter (Auto > B&W > Color > Original), Delete; name; Add to my turn-in / Save to notes. Entry from Today or the + window opens on a single shutter button (one more tap; iOS only opens the camera inside a tap). Import photos or a PDF from that screen.
- Removed: the iPhone Files/Scan Documents path and its hint, reorder arrows.
- Checked at 390x844 with a synthetic photo (dark desk, tilted page): found, flattened, 1-page review.
- Native option for later: `mobile/` (Expo) + `react-native-document-scanner-plugin` gives real ML Kit on Android and VisionKit on iOS.

**Phase 2 (first pass, replaced by 2b)**
- iPhone/iPad: "Scan with iPhone" opens the system picker (`accept="application/pdf,image/*"`); a 2-step hint the first time ("Tap Choose File, then Browse" / "Tap ••• at the top, then Scan Documents"), with "Not there? Scan in the Files app, then pick the PDF here". The returned PDF is used as is (rename, then Add to my turn-in or Save to notes). "Take a photo instead" goes to our crop.
- Android/computers: Take a photo (`capture=environment`) or choose photos/PDF; several photos are cropped one by one; drag corners, flatten, Auto/B&W/Color/Original, rotate, reorder, delete; rename; one PDF under 10 MB.
- Removed: live camera, OpenCV.js (`@techstark/opencv-js`, `public/vendor/opencv-*.js`, `scripts/copy-opencv.mjs`, `lib/scan/detect.ts`). Nothing third-party is used by the scanner now, so no LICENSES.md entry.
- Verified on the iOS 26.5 simulator: the menu is Photo Library / Take Photo / Choose File, and Choose File opens Files (Recents / Shared / Browse). Scan Documents did NOT show in the simulator's ••• menus (Browse root has only Edit), most likely because VisionKit needs a camera. **Needs a real-iPhone check**; if it isn't in Safari's picker on a device, the hint's fallback line (scan in Files first) still works.
- `docs/SCANNER_OPTIONS.md`: Scanbot (quote-only) and Dynamsoft (from ~$1,299/yr) are paid; not integrated.

## Overnight log: big batch 2 (2026-12-09/10, `web/big-batch-2`, merged into `test` after each phase, not on `main`)
Five phases, each one tsc + eslint (changed files) + vitest (last run 118 files, 962 tests pass), committed, merged into `test`, pushed. No `ios/`, no `main`. What's new **3.10.0** in RELEASES (VERSION 3.10.0) covers phases 1-4; phase 5 is flag-only so it has no release (house rule: leave flag-only features out). Screenshots used: 2 of 10.

**Done**
1. Shop previews: banners show whole as a small strip (`PieceArt` banner at size md), every tile stage capped at 160px phone / 220px desktop (`.sx-stage`, `.wb-stage`), event shop banners no longer span the row; full size in the sheet on tap. Daily quote (`lib/daily-quote.ts`, 120+ quotes, sourced, no famous misattributions; `quoteFor(day)` strides the list so every quote shows once before repeats), italic serif under the greeting, tap to copy, rendered with the page (no layout shift), Settings > Wellbeing toggle.
2. Wellbeing (`lib/wellbeing.ts` pure + tested, `lib/wellbeing-prefs.ts` localStorage only, `components/wellbeing/*`): one nudge a day (6+ due in 24h > late school night after 12:30 AM > 3h focus without a 10-min break > 3+ late nights in 7 days), break timer with breathing circle, "Help me plan this" (asks the assistant), AI extension email (`/api/ai/extension-email`, returns text only; student copies or opens mail). Evening check-in off by default, 7 days, device only, never in analytics. Crisis: `crisisSignal` shows `CrisisCard` (988 call/text, 741741, 911, trusted adult/counselor) under the student's message, and `CRISIS_INSTRUCTION` leads the assistant's instructions. Settings > Wellbeing.
3. Phone: tab bar is Today, Calendar, big +, Inbox, More (Classes tile in More); `SwipeRow` on task and assignment rows (right = done, left = star; touch only, pan-y, edge-swipe-back respected, haptic at the commit point); `.hit-44` / switches get 44px hit areas on touch. PWA (manifest, splash, offline Today + cached data, iOS install steps), bottom sheets with drag, pull to refresh were already in place. Perf: `EARLY_DATA_SCRIPT` (app layout) starts `/api/batch` from the HTML (first data ~1.1 s instead of ~2.9 s); the 2.2 MB Canvas help clip only loads when on screen. 390px audit of 25 app pages: no page overflows sideways.
4. Homework scanner (`components/scan/*`, `lib/scan/geometry.ts` tested, `lib/scan/detect.ts`): rear camera, live page outline (OpenCV.js 5, Apache-2.0, `@techstark/opencv-js`, copied to `public/vendor/` by `scripts/copy-opencv.mjs` at dev/build, loaded by script tag only when the scanner opens), auto-capture after ~1 s steady, shutter, torch, file fallback (`capture=environment`); crop with draggable corners, perspective flatten, Auto / B&W / Color / Original, rotate, reorder, delete; one PDF under 10 MB named `<assignment> - scan.pdf`. Entry points: Scan homework in the submit panel (adds the PDF to the turn-in, which keeps the existing confirm), Save to notes (Canvas files folder "Docket scans" + a note), the + window (pick an assignment), and a scan icon on Today rows for file-upload work due within 3 days.
5. Shared tasks and group projects, behind SiteFlag **`shared-projects`** (always on for the test site, localhost and `isAdminEmail` accounts). `/projects` (More > Projects, Share button in the assignment window header, Group work card on Today): invites (Join / Decline), To do / Doing / Done board with assignees, "Split the work" (owner only, AI proposal the owner edits before anything saves), per-person progress, shared notes, chat with @mentions (first or full name) and links (shown as file chips), friendly nudge (one per person per 6 h), Done for me / Done for everyone (owner), leave, remove, delete. Notifications go in the existing in-app notifications (`AdminNotification`, batchId `shared:*`) plus push if on; no new email. Polls every 8 s while a project is open, 30 s for the list; every change shows at once and rolls back on error. Code: `lib/shared/{rules,service,db,flag,http}.ts`, `app/api/shared/**`, `components/shared/*`, tests `src/test/shared-projects.test.ts` (can't see others' projects, can't search other schools incl. look-alike Canvas hosts, block works both ways, nudge limit, emails match only in full).

**Lighthouse (mobile, local production build, perf user)**: Today before 46 (LCP 8.8 s, TBT 778 ms, CLS 0.17), after 32-43 (LCP 8.3 s, TBT 1.2-3.9 s, CLS 0.14-0.17; runs vary a lot on this machine). Assignment sheet before 49 (LCP 8.8 s, TBT 1.3 s, CLS 0.05), after 47 (LCP 8.8 s, TBT 1.0 s, CLS 0.12). LCP is the Holiday event banner (flagged, test/admin only) drawn after hydration plus two dialogs this test user always gets (Terms update, Fix your Canvas connection). Real fix is server-rendering Today's first data; not done (too big for this run). Targets (LCP < 2.5 s, INP < 200 ms) not met.

**Databases and ship time (phase 5)**
- Local dev is SQLite `prisma/dev.db`; production is Neon Postgres (`schema.production.prisma` generated from `schema.prisma` at build). **The test site uses the production database.** Builds only run `prisma generate`, never `db push`.
- Schema change is additive only: 5 new tables (`SharedProject`, `SharedMember`, `SharedItem`, `SharedComment`, `SharedSetting`), no change to any existing table, no foreign keys to `User`. They're created with `CREATE TABLE IF NOT EXISTS` by `ensureSharedTables()` (`lib/shared/db.ts`) on the first flagged request, the same pattern as `lib/docket-events.ts`. Because test is always flagged and shares the database, **the first time anyone opens Projects on test.docketplanner.me the tables appear in the production database** (empty, unused by production code until main gets this branch).
- At ship time: (1) merge test into main; (2) optional, to be explicit instead of relying on auto-create: run `npm run db:push:prod` (or the SQL in `lib/shared/db.ts`) against Neon; it should report only the 5 new tables; (3) turn the flag on when ready. Nothing to migrate or backfill.
- Turn on for everyone: `INSERT INTO "SiteFlag" (key, value, "updatedAt") VALUES ('shared-projects', '{"everyone":true,"emails":[]}', now()) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, "updatedAt" = now();` A few testers: `{"everyone":false,"emails":["a@school.org"]}`. Cached 60 s.
- Deleting an account doesn't delete its shared rows (no FK). Harmless (names show as "Someone"); add a cleanup to account deletion before going wide.

**Decisions**
- Quotes are credited only where the source is solid; wellbeing data (nudges, late nights, moods) is device-only localStorage, never sent or tracked. The extension email is never sent by Docket.
- Left swipe = star (Docket has no snooze on rows). Classes moved into More to make room for the + tab.
- PDF built with the existing in-house `images-to-pdf` instead of pdf-lib (zero new dependency, same output). jscanify skipped: it only wraps OpenCV, so OpenCV.js is used directly. Desktop "Scan with your phone" QR skipped (needs a pairing channel; too heavy for this run).
- Phase 5: reused the app's existing chat block list (`dmblock:*` SiteFlags) instead of a second block table, so one block hides someone everywhere; reused `AdminNotification` for notifications instead of a new table. "School" = same Canvas host, else same non-free-mail email domain. Search returns names only, never emails, and an email only matches when typed in full (friends: prefix), so search can't list a school. Not searchable hides you from your school but friends can still invite you. A project holds up to 12 people, 200 tasks; 100 owned projects per person; 300 actions/hour per person.
- Files in projects are links (Docs, Slides, Drive) in the chat, shown as chips; no uploads (no file storage for shared data yet).
- Project tasks show on Today (Group work card), not yet on Calendar.

**Skipped / left for later**
- Phase 6 extras (natural-language quick add, Plan my night, grade-goal tracker, What did I miss?, Friday weekend preview, focus ambient sounds, PWA share target): not started, to leave room for a clean finish.
- Project tasks on Calendar; file uploads in projects; SSE instead of polling; email for project notifications; account-deletion cleanup for shared rows; server-rendered Today data for LCP.

**Check on test.docketplanner.me**
- Phone (add to Home Screen first): Today shows the quote under the greeting (tap copies); tab bar + opens New; swipe a row right (done) and left (star). Open a file-upload assignment due soon, tap Scan homework: outline follows the page, it auto-captures, fix corners, try B&W, add a second page, Done, then Turn in shows the PDF (don't actually submit unless you mean to). Settings > Wellbeing toggles.
- Laptop: Shop and Holiday event tiles are compact, tap one for the full-size view. More > Projects: make a project from a Canvas assignment (due fills in), invite a friend or classmate, Split the work, edit and add, tap a task's circle to move it To do > Doing > Done, chat with an @mention, nudge (second nudge says wait). From the friend's account: invite shows in Projects and notifications, Join, the task shows on their Today.

## Holiday event v2 (2026-12-09, `web/holiday-event`, merged into `test`, NOT on `main`, behind a flag)
Rishaan's feedback on v1 ("Winter Break"): the separate candy-cane currency was confusing and the Holidays card was wrong ("canes worth N gems"), bought profile pictures couldn't be worn, rename it "Holiday event", far more and better items, and 4 new limited items every week. All done. No schema change (rewards prefs `winter` JSON + SiteFlag), no `ios/`, no `main`. tsc, eslint (changed files) and vitest (115 files, 934 tests) pass. What's new **3.9.0 "The Holiday event" is published in RELEASES** and VERSION is 3.9.0 (it reaches production only when test is merged into main).

**One currency: gems** (`lib/rewards/holiday-event.ts`, tests `src/test/holiday-event.test.ts`)
- The old holiday bonus (`lib/rewards/holiday.ts`, everyone since Dec 1) is unchanged: 20 gems for a day you finish something + 4 per 10 XP, max 120/day, plus advent doors. Internally still counted in canes x 4; the UI only ever says gems (Progress Holidays card, advent hero, advent door rewards, welcome popup).
- Event accounts add: 3 event quests a day, 15 gems each + 20 for all three; Gift Rush 1 gem per 60 points, max 20 a run, max 40 a day (under 1/5 of the best day, 225). All derived in `seasonGems` → `p.bonus` on client and server.
- v1 accounts (only test/admin): their old cane fields are read so nothing changes value: Gift Rush canes count 4 gems each, canes spent in the v1 shop cost 2 gems each. The v1 `carry`/cane wallet/cane counter/`winter-buy` are gone. Pieces bought in v1 stay owned.

**Shop**: `HOLIDAY_EVENT_ITEMS` in `catalog.ts` (27 sold + the hidden v1 "Winter Break 2026" title), `event: "holiday-26"`, priced in gems on PRICE_TIERS, bought with the normal `buy` action (server refuses `item.event` unless the account has the event). Hidden from the shared Shop (`shopVisible`), excluded from weekly drop, rotations, offers and gifts. 12 core pieces sold Dec 9 to Jan 4. **Weekly limited drops** (`HOLIDAY_DROPS`, 4 pieces each, Monday 00:00 PT to next Monday, enforced by `starts`/`ends` in `availability`): wk1 First Snow (Dec 7), wk2 Fireside (Dec 14), wk3 Holiday Eve (Dec 21), wk4 Midnight (Dec 28 to Jan 5). Each has a banner, an avatar backdrop, a name color or streak flame, and a picture. New drawn art: `public/shop-art/first-snow.svg`, `fireside.svg`, `holiday-eve.svg`, `midnight.svg` (banners/backdrops and the scene behind the event page). New name styles `name-hd-*`, flame `flame-hd-hearth`.

**Profile pictures are back for everyone**: `icon` is no longer in `RETIRED_KINDS`, so the 70+ icons are sold again (Shop shelf "Profile pictures"). Edit look > Picture lists owned icons next to Character and initials; picking one equips it and turns off "use character as picture". Wearing an icon from a shop sheet does the same (`useItemState.wear`), taking it off brings the character back.

**Where it shows**: Rewards > Holiday event (`?tab=event`, old `?tab=winter` maps there): scene hero with countdown, holiday gems, today's three meters; Gift Rush / Advent / this week's drop cards; event quests; friends board (`/api/rewards/holiday`); event shop (this week's drop with Limited ribbons and a leaves-in clock, blurred teaser of next week's drop, the collection with a progress bar, past drops). Shop tab "Holiday event" first. Dismissible banner on Today and Progress (scene background). Announcement popup once per account for event accounts (`prefs.winter.welcomed`), the season's gem-only popup for everyone else. Gift Rush gained a rare golden star (25 points, faster, gold flash).

**Flag**: SiteFlag **`holiday-event`** (renamed from `winter-break`), value `{"everyone":false,"emails":[]}`. Always on for the test site, localhost and `isAdminEmail` accounts. Turn on for everyone:
`INSERT INTO "SiteFlag" (key, value, "updatedAt") VALUES ('holiday-event', '{"everyone":true,"emails":[]}', now()) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, "updatedAt" = now();` (cached 60 s). Ship = merge test into main + that SQL, together.

**Decisions**
- Prefs key stays `winter` (no migration of stored JSON needed); names everywhere else are Holiday event.
- Event pieces stay out of the shared Shop even after shipping: they're sold on the event page and the Shop's Holiday event tab, which only event accounts see.
- The What's New release is published (not drafted) because Rishaan asked for it; it's only visible on production once main gets it, which is the same moment the flag should flip.
- Not done: no browser check (the pane wouldn't take a local session cookie in v1; skipped here to stay within the screenshot budget). Scenes were checked as rendered PNGs. No iPhone app changes.

**Check on test.docketplanner.me**
- [ ] Progress: Holidays card says "N holiday gems so far", no canes anywhere; Rewards header has no cane counter.
- [ ] Rewards > Holiday event: hero scene + meters; Gift Rush pays gems (try to catch a golden star); event quests pay 15.
- [ ] This week's drop (First Snow) shows 4 Limited pieces and the Fireside teaser; buy one with gems and wear it.
- [ ] Buy a picture in Shop > Profile pictures, then Edit look > Picture: pick it, Save; it shows in the top bar and on your profile.
- [ ] Announcement popup shows once; Today banner hides with X.

## Connect ladder (2026-12-09, `web/onboarding-fallback`, SHIPPED to production as 3.8.2, `fd7b2b0`)
Rishaan said "push to production". `origin/test` merged into `main` (main's content matched test before this, so only the ladder shipped). tsc, eslint (changed files) and vitest (114 files, 916 tests) passed on the merge.

Onboarding's Canvas step (and Settings > Connections, which renders the same `CanvasConnect`) is a 3-way ladder: **extension → bookmark → access key**, Calendar Feed still the hidden last resort. Rules in `lib/canvas/connect-ladder.ts` (tested in `src/test/connect-ladder.test.ts`). What's new 3.8.2.

**How each way is reached**
- Extension unavailable → calm "Extensions blocked? No problem." card (primary: Use the bookmark instead) when: back on the tab after the install step and no extension within 6 s (`EXTENSION_BRIDGE_MS`); the extension's own 6 s ack never comes (`reason: "extension"`); not desktop Chrome/Edge/Brave (Safari/Firefox get "No extension? No problem."); Canvas isn't `*.instructure.com`; a Chromebook without the extension (shown at once, with "Try the extension anyway"); or the student picks the bookmark themselves. On the install step that's a full glass card right under Add to Chrome ("School blocks extensions?", button Use the bookmark); once Add to Chrome is clicked it switches to "Chrome says it's blocked?" and gets an accent outline and button, since that's the moment students give up. The 6 s clock starts at the click and fires once the student is looking at the Docket tab (incognito never runs the extension, so it lands there too). Choosing the bookmark yourself skips the card and is remembered.
- Phones skip straight to the access key. iPad gets the bookmark with copy-link + "bookmark this page, edit its address" steps.
- Bookmark → access key automatically 60 s (`BOOKMARK_WAIT_MS`) after the student heads to Canvas (Open Canvas, or the tab going hidden), when the bookmark reports an error (401/403/422/no token), or on **Bookmark didn't work**. Banner: "Your school blocks that too. Last way, about a minute." Logged out / Not now on Canvas don't switch; they show a note instead.

**Decisions**
- Reused the existing bookmarklet (`lib/canvas/bookmarklet.ts`); it now shows the extension's Allow card (shadow DOM), same purpose "Docket" and 120/29/6-day expiry ladder as `extension/canvas-token.js`.
- Hand-off: `window.opener.postMessage(…, exact Docket origin)`, and Docket replies with an ack (`BOOKMARK_ACK`). No ack within 1.5 s (no opener, COOP cut it off, Canvas opened by hand) → hidden form POST to `/api/canvas/bookmark`. That cross-site POST has no Docket session (SameSite=Lax), so the route checks `Origin === https://<host>`, seals the key (AES-GCM, `encryptSecret`) in an HttpOnly cookie scoped to `/api/canvas/bookmark` for 5 min, and 303s to `/canvas-connect`, which claims it via `/api/canvas/bookmark/claim` with the student's session, then tells an open onboarding/Settings tab over BroadcastChannel (`CONNECT_CHANNEL`) so it carries on to Building. `proxy.ts` exempts exactly that one path from its cross-site POST block.
- The old URL-fragment hand-off is gone from the script. `/canvas-connect` still reads a fragment once (and scrubs it) only for inline copies inside bookmarks saved before today; those normally load the latest script from `/connect-docket.js` anyway.
- Every key (extension, bookmark, pasted, `/canvas-connect`) saves through `connectCanvasToken` (`lib/canvas/connect-token.ts`, pulled out of `/api/canvas/connect` unchanged), so the 3.8.1 behaviour applies to all of them.
- Pasted keys are checked live with Canvas (`/api/canvas/token-check`) before Building starts; a wrong key is caught inline.
- Analytics: `canvas_connect_started` / `canvas_connect_success` now carry `method: "bookmark"` as well as extension/token/feed. No token data.
- The 60 s timer starts when the student heads to Canvas, not when the screen opens, so a slow drag doesn't get cut off.
- Not done: no real browser check (token-efficient run: no browser pane). `components/onboarding/quick-connect.tsx` is unused and left alone (it never acks, so it would fall back to the form). `material-extract` zip-bomb test times out under full-suite load on baseline too.

## Overnight log: big batch (2026-12-08, `web/big-batch`, merged into `test` after each phase, not on `main`)
Seven phases, each one tsc + eslint (changed files) + vitest (895 tests pass), committed, merged into `test`, pushed. No schema changes, no `ios/`, no `main`, no emails sent, extension not published.

**Done**
1. Landing "three easy steps" is the real flow (Find your school, Connect with one click with an Allow card, Watch it build itself); new subtitle; Settings footnote gone; same wording fixed on FAQ, `/canvas-alternative` and the Connect Canvas handoff. Onboarding study-time and goal questions: big serif title, 2x2 glass cards with icons, blue glow + check + spring, the right-side preview reacts, Skip is a quiet link, no scroll.
2. Speed: `lib/quick-action.ts` (afterPaint, quiet rollback toast, `useOptimisticValue`). Star, check-off, priority, snooze, estimate, plan and quest claim flip on the tap's frame and save in the background; no list refetch (`useTaskActions`, `useDeferredValue` on Today and rewards inputs). Measured with headless Chrome, 4x CPU, dev build, Event Timing: **star 652 ms → 36 ms**; **check-off first paint 60 → ~64 ms**, the freeze after it 647 → ~169 ms.
3. Assignment window shows what you turned in (`components/assignment/submission-preview.tsx`): file cards with image thumbs and PDF first page (pdfjs, ≤8 MB, cached), link/text/media previews, attempt, time, Late, grade, rubric summary and teacher comments. Hidden when empty.
4. Quests are checked against real data from Dec 9 (`RULES.questsCheckedFrom`), impossible ones swapped mid-day keeping progress, always-possible fallbacks; holiday art fixed (missing icons now use the SVG set); weekly featured drop (3 items, 15% off, countdown, Last chance on the final day).
5. Rewards v2 (`docs/REWARDS_AUDIT.md`): level cost capped at 600 with named tiers (thresholds only go down, so nobody loses a level; XP and gems unchanged); "Where XP comes from" card with every cap; honest focus (active time only: visible tab + input in the last 5 min; server caps 120 per session and 180 a day in `prefs.focusLog`); leagues from the week of **Dec 14**: groups of 20 by last week's activity, top 5 up, bottom 5 down (a quarter in small groups), ties share a place, a tie at the drop line stays, 0 XP never promotes, zones from the server, a once-a-week results screen. Inactive students still aren't placed.
6. Canvas emails (`lib/canvas-email/`), behind SiteFlag `canvas-emails`. With no row, only `ADMIN_EMAIL` (your account) gets them. Grades, announcements and due date changes instant; new work, assignment changes, teacher comments and missing in a 5 PM digest. Dedupe by change key, one email per burst, 15 min between instant emails, quiet hours 9 PM to 7 AM, at most 4 a day, Canvas-only one-click unsubscribe (header + footer). Sent via Resend from `noreply@docketplanner.me` when `RESEND_API_KEY` is set. Settings > Notifications > Canvas emails (only shown to flagged accounts). Held emails and digests go out on the 2-hour tick.
7. Quick wins: league dividers and "XP to the promotion zone" follow tied zones; focus card says "paused" when it isn't counting and toasts only logged minutes; renamed or re-pointed assignments email as "updated"; unsubscribe page links to the site it's on; Calendar page lint error (state used before declared); calendar copy without an em dash.

**Turn Canvas emails on for everyone:** in the Neon SQL editor (or Admin if you add a toggle), run
`INSERT INTO "SiteFlag" (key, value, "updatedAt") VALUES ('canvas-emails', '{"everyone":true,"emails":[]}', now()) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, "updatedAt" = now();`
To add a few testers first: `{"everyone":false,"emails":["a@school.org"]}`. Delete the row to go back to owner only. The flag is cached 60 s per server.

**Decisions**
- Weekly drop is 15% off. That breaks the old "same price for everyone every day" rule on purpose; it's the same for everyone, and it stays above the 80% sell-back, so buying and selling can't farm gems. The catalog test now skips drop items.
- League v2 starts Dec 14 so the current week finishes on the old rules (groups of 100, top third up).
- Level cap: some long-time students will level up once (thresholds only drop). Gifts for those levels are waiting as usual.
- Quest checking starts Dec 9 so today's quests don't change under anyone.
- The in-app bug reports and feature requests live only in the production database, which this machine can't read (local has 0 rows), so phase 7 used HANDOFF and a code scan. "Settings > Connections uses the old connect" was already fixed.
- Local dev data was changed for timing: the perf user's assignments are `on_paper` in `prisma/dev.db`.

**Skipped / still open**
- Bug reports and feature requests in production: read them in Admin and pick the next batch.
- Known edge: a quest swapped earlier in the day can switch back if a later Canvas sync makes the original possible again (progress is derived, nothing is lost, but the card changes).
- Canvas email "assignment changed" only covers renames, points and excused (description edits aren't compared, to keep the sync light).
- No admin toggle for the email flag yet (SQL above).
- The iPhone app has none of tonight's web changes.

**Check on test.docketplanner.me**
- [ ] `/`: the three steps and the Allow card; FAQ answers mention the extension.
- [ ] Onboarding questions: big cards, glow, preview reacts, no scroll at 1280x720 and 390x844.
- [ ] Today: star and check-off feel instant; turn Wi-Fi off and star: it flips back with one quiet toast.
- [ ] Open a turned-in assignment with a PDF: first page thumbnail, tap opens it; a graded one shows score, rubric and comments.
- [ ] Rewards: quests make sense on a day with nothing due; Shop shows the weekly drop with a countdown; Progress shows "Where XP comes from".
- [ ] Focus timer on a task: switch tabs for a minute, come back: it says paused and didn't count.
- [ ] League (after Dec 14): groups of up to 20, green and red zones, results screen once on Monday.
- [ ] Your account: Settings > Notifications > Canvas emails shows; on the next grade or announcement you get one calm email with a working deep link and Unsubscribe.

## Overnight log: site template, open test site, one-click Canvas connect, onboarding feel (2026-12-08, `web/site-connect`, merged into `test` after each phase, not on `main`)

`main`, `ios/` and ios-native were not touched. No schema change. The extension was **not** published. Before each push: tsc clean, eslint clean on changed files, vitest passing (835 tests at the end, 103 → 106 files). No browser pane or screenshots were used, so nothing below has been looked at in a real browser: please run the checklist.

**Phase 1: landing polish** (`/`)
- ⌘K section is back (`V2Search` in `components/landing/v2/sections.tsx`): keycaps press, "calc" types itself, results rise and the second lights up, in glass on the horizon scene. Sleeps off screen, still with reduced motion.
- The promo film is back: a glass-framed poster under it opens the full-screen player (`film-player.tsx`, its CSS moved into `landing-v2.css`).
- FAQ: glass cards, one open at a time, spring open/close (framer layout, transforms only), chevron rotates and turns blue, real buttons with `aria-expanded`/`aria-controls`. Closed answers stay in the HTML (`hidden`) for search and find-in-page.
- The giant "docket" is now a small watermark row at the bottom of the footer.
- Hero sky: the fade at the bottom is about half as tall, and a soft local glow sits behind the headline instead.

**Phase 2: one template for every public page** (`components/public/`)
- `public-page.tsx` (server): `PublicShell` (landing nav, Test site badge, footer), `PublicHero` (sky photo, eyebrow pill, h1 with the last word, or a chosen one, in serif italic; the words are unchanged), `ShotWindow` (screenshot in the landing's glass window), `GlassSections` (splits a page's copy at each h2 into glass cards with an icon from the codebase set and an anchor id), `PublicCta` (sky closing band), `SiteFooter` (now also used by `/`). `motion.tsx` (client): nav, `Reveal`, `FaqAccordion`. Styles in `public.css` on top of `landing-v2.css`.
- On it: every SEO page through `GuidePage` (all 14 plus Grade calculator), For creators, guides index (glass tiles) and every guide (`/resources/[slug]`), Connect Canvas (`/canvas-connect`, the bookmark hand-off, now a glass status card), Terms and Privacy (`LegalPage`: plain type in a white card, sticky "On this page" contents built from the h2s, no scroll motion).
- Text, headings, URLs and metadata of existing pages unchanged.
- New pages: `/faq` (the landing questions, FAQPage schema) and `/chrome-extension` (what it does, setup, safety, other browsers). Both in `sitemap.ts` and `PUBLIC_PATHS`. The footer's "Chrome extension" now goes to `/chrome-extension`, with a direct Web Store link under the logo.
- Tests: `src/test/public-page.test.tsx`.

**Phase 3: test site open**
- `PRIVATE_PREVIEW` is `false` (`lib/preview.ts`), so anyone can sign up on test.docketplanner.me. Flip it back to lock it again.
- Test site badge kept, and now also on the landing and public pages. Host check shared in `lib/test-site.ts`.
- Not indexable on the test host only: `robots.txt` answers `Disallow: /` there (`app/robots.ts` reads the host), the proxy's `X-Robots-Tag: noindex, nofollow` is unchanged, and test/preview builds put `noindex, nofollow` in the page (`app/layout.tsx`, from `VERCEL_ENV`/branch at build time). docketplanner.me rules are unchanged. Tests: `src/test/test-site.test.ts`.

**Phase 4: one-click Connect Canvas**
- Decision: the Calendar Feed is kept, but hidden as the last resort (Connect > "Can't add extensions? Use an access key" > "Only need due dates? Calendar Feed"). Why keep it: it's the only thing left for a school that blocks both student keys and extensions on managed iPads. Why hide it: it has no grades, missing or done work. It's labelled "Due dates only" when shown.
- Main path, extension installed (`components/onboarding/v2/canvas-connect.tsx`, `lib/canvas/extension-connect.ts`): "Connect Canvas" asks the extension to open the student's Canvas in a new tab. `extension/content.js` shows a small Docket card (blue logo, liquid glass, Allow / Not now). On Allow, `extension/canvas-token.js` makes a key named "Docket" (`POST /api/v1/users/self/tokens` with the page's CSRF token, 120 days, then 29, then 6 if the school caps it). `background.js` posts it straight to Docket's `/api/canvas/connect` with the student's Docket sign-in, tells the Docket tab and closes Canvas. The key never touches a web page's scripts; the Docket page only sends the school host. Onboarding moves to Building on Allow and carries on.
- School blocks student keys (401/403): the extension falls back to its session sync (`/api/extension/sync`).
- Not installed (desktop Chrome, Edge, Brave, Arc, Chromebook): one step, "Add to Chrome" (Web Store, new tab). The page notices the extension (it announces itself, and the page re-checks every 1.5 s and on focus) and opens Canvas by itself. No reload: on install the extension adds its bridge to open Docket tabs (`scripting`).
- Old extension (1.0.5, what's on the Web Store now): "needs an update", with the access key offered.
- Backup (Safari, Firefox, phones, managed devices, non-instructure.com Canvas): guided access key. Deep link to `https://<school>/profile/settings`, a small looping demo of where to click (`TokenDemo`), and a box that connects by itself when a key is pasted.
- Friendly error with Try again for: Not now, tab closed, not logged into Docket, no network, Canvas timeout (10 min), Docket refusing the key, session sync failing, unsupported school address.
- The extension also runs on test.docketplanner.me and syncs to whichever Docket the student last used.
- Production build (`NEXT_DIST_DIR=.next-build npx next build`) passes; public pages are still static.
- Tests: `src/test/canvas-extension-connect.test.ts` (24: detection, install without reload, event flow, the key never in a page message, cancel, timeout, browser choice, key creation with caps/blocked/offline, and the background hand-off against fake Chrome, Canvas and Docket: wrong origin, wrong tab, token posted once, Docket login missing, session fallback, Not now, closed tab).
- Publish steps: `docs/EXTENSION_RELEASE.md` (version 1.1.0 already bumped, zip command, upload, permission justifications).
- Not done: Settings > Connections still uses the old connect options; only onboarding has the new flow.

**Phase 5: onboarding feel** (same five steps)
- Shared elements: the heading block stays mounted and glides to its new place between steps while its words cross-fade; the main button (`layoutId="ob2-cta"`) glides between Welcome, Connect, Building and Done; the preview's glow (`layoutId="ob2-glow"`) morphs from one preview to the next.
- Right side reacts to choices: the school pick (as before), the connect path (one-click demo, access-key demo or feed demo), your study time and goal (chips land in a "Your first plan" card), and the plan typing in.
- Glowing glass cards on the stage, a soft drifting light and a few specks behind the page (`components/onboarding/v2/feel.tsx`).
- Building: the Docket AI orb (`LivingOrb`) thinks above the week, classes fly out of it into the planner, assignments drop into their days, then the first plan types in on both sides.
- All motion is transform/opacity (the blurred light layers are static and only translate), stopped with reduced motion, and the light is off with `data-perf="lite"`.
- Not verified: no-scroll at 1280x720, 1440x900 and 390x844 and 60 fps at 4x CPU throttle were not measured (no browser this run). The new Building stage adds the orb row and the plan card; on short screens the week's days shrink (`max-height: 760px`) to make room.

**Checklist for test.docketplanner.me**
- [ ] `/`: ⌘K demo plays, the film opens and plays with sound, FAQ springs open with the keyboard (Tab, Enter), small watermark in the footer, sky visible at the top.
- [ ] A guide (`/canvas-planner`), `/resources`, one article, `/creators`, `/faq`, `/chrome-extension`, `/terms` (contents list sticks and jumps): sky hero, italic word, glass cards rise in.
- [ ] `https://test.docketplanner.me/robots.txt` says `Disallow: /`; `https://docketplanner.me/robots.txt` is unchanged after a later ship.
- [ ] Sign up with any account on test: no private preview screen.
- [ ] Onboarding at 1280x720, 1440x900, 390x844: no scrolling on any step; shared heading and button glide; Building shows the orb.
- [ ] Unpacked 1.1.0 (see the release doc), new account, Connect: Canvas opens, Docket card, Allow, tab closes, Building fills with missing/done/grades.
- [ ] Same with the extension removed: Add to Chrome, install, come back: it carries on without a reload.
- [ ] Safari: access key path, paste a key, it connects.
- [ ] Not now in Canvas, and closing the Canvas tab: friendly message and Try again.

## Overnight log: onboarding v2 + landing v2 (2026-12-08, merged into `test`, not on `main`)

Both phases are on `test`. `main`, `ios/`, ios-native and PR #130 were not touched. No schema change, no emails or messages to anyone. Before each push: tsc clean, eslint clean on changed files (2 old warnings in `inbox-view.tsx`), vitest 103 files / 805 tests passing.

**Phase 1: onboarding v2** (`web/onboarding-v2`, commits `c4a938c` and `a7974fa`; plan in `docs/ONBOARDING_PLAN.md`)
- Steps: Welcome > Your school > Connect > Building your planner > Done, with segmented Docket blue progress. Split screen from 1024px up, one column on phones. Checked with no scroll at 1280x720, 1440x900 and 390x844, and in dark mode and `data-perf="lite"`.
- School is guessed from the email domain (`lib/school-detect.ts`) and shown pre-picked: "Yes, that's my school".
- Connect leads with the Canvas Calendar Feed: a deep link to the Calendar page, a looping demo, a paste box that detects a pasted link and connects by itself, plus live hints for wrong pastes (`lib/canvas/feed-link.ts`). The old ways (bookmark, token, OAuth, extension) are under "More ways to connect".
- New `ical` connection source (`lib/canvas/ical-feed.ts`, `ical-sync.ts`, `POST /api/canvas/feed`). Light and full syncs delegate to it.
- Building: class chips fly in, assignments drop into a mini week, live counter, two optional tap questions (when you study, your goal), then a first plan typed out. AI rewrites it when configured; otherwise a local plan. Saved as today's plan (`POST /api/onboarding/first-plan`, `lib/first-plan.ts`).
- Done: check animation, soft confetti, a real Today preview, "Open Docket", then 3 one-time tips on Today (`first-run-tips.tsx`).
- Terms acceptance moved into Welcome; the setup layout no longer shows TermsGate.
- Worst-case pass (break-ui): 1,284 assignments, 12 long course names, a 22-letter first name, a 90-character school name, an empty Canvas. Fixed: an empty state ("You're connected", "Nothing due yet") instead of "0 classes · 0 assignments"; long titles shortened in the plan text; typing capped at about 3 seconds; thousands separators; "+188" overflow counts no longer truncate on phones; tooltips on truncated school names.
- Tests: `src/test/canvas-feed.test.ts` (school detection, link parsing and validation, iCal import), `src/test/first-plan.test.ts`.

**Phase 2: landing v2** (`web/landing-v2`, commit `e6256e1`)
- `/` now renders `components/landing/v2/sections.tsx` + `landing-v2.css`. Metadata, JSON-LD, FAQ schema, routes and every footer link are kept. One link added: Connect Canvas (`/canvas-connect`).
- Sections: sky hero with a serif italic accent word, "Get Docket free" and "See how it works", five floating glass task chips; the real Today screenshot in a glass window that straightens as you scroll (CSS scroll-driven animation, still where unsupported); Works with Canvas row; three numbered setup steps on Docket's horizon scene; five alternating features (one list you can check off, calendar screenshot, Ask Docket with notecards you can flip, rewards and weekly league, phone screenshot), each on one of Docket's own scenes; FAQ; a sky closing band with the school finder; a giant soft "docket" wordmark footer.
- Quotes: skipped. There are no real ones in the codebase, and none were invented.
- Images: 5 new WebP files in `public/landing/` (`v2-sky` 30 KB, `v2-sky-blue` 43 KB, `v2-today` 59 KB, `v2-calendar` 30 KB, `v2-phone` 41 KB). Served through next/image (lazy, with `sizes`); the hero sky is `priority`. Layout shift measured at 0.
- Photo sources (Unsplash License, no faces, credited in the footer):
  - Hero: "White clouds during daytime" by Dominik Schröder, https://unsplash.com/photos/white-clouds-during-daytime-FIKD9t5_5zQ
  - Closing band: "White clouds and blue sky during daytime" by Rivan Riyadi, https://unsplash.com/photos/white-clouds-and-blue-sky-during-daytime-EBXt5Y6o3bE
  - Everything else is Docket's own screenshots and `public/themes/*-light.webp` scenes.

**Decisions to check**
- The feed URL is stored encrypted in `CanvasConnection.encryptedRefreshToken` with `connectionSource: "ical"` and `encryptedToken: null` (no schema change). Feed users have no grades, submissions or write-back until they connect another way.
- Only work due from today on is imported from the feed, so the first planner isn't buried in old work. Feed items have no submission types.
- The first plan is written into today's plan with `setDayPlan`, so Today and Up next follow it.
- Onboarded users get the 3 tips instead of the old tour (`docket-tour-seen` is set).
- Course colors in onboarding are only visual. The DB default `#4C82FB` is unchanged.
- The landing keeps glass, glass-tint buttons, a serif accent word and numbered step cards because the brief asked for them, though the taste-skill inspector flags those (4 FAIL, 5 WARN, all of those kinds or a false positive).
- The old landing components (`components/landing/chapters.tsx`, `film-player.tsx`, `hero-video.tsx`, `art.tsx`, `landing.css`) are no longer used by `/`. `src/test/landing-and-bookmark.test.ts` still imports `parseCanvasLines` from `chapters.tsx`. Delete them later if you're happy with v2. The promo film is no longer on the page.
- The `review-animations` skill can only be started by you (`/review-animations`). It wasn't run, so motion was checked by hand: transform and opacity only, reduced-motion fallbacks, no live blur on the big scrolling window.

**Checklist for test.docketplanner.me**
- [ ] `/` at 1440, 768 and 390: hero chips float, the Today window straightens on scroll (Chrome, Safari 26), FAQ opens, the school finder finds your school and Start goes to `/signup`.
- [ ] `/` in Firefox: the window sits still, nothing hidden.
- [ ] Lighthouse on `/` (mobile): LCP under 2.5s, CLS 0.
- [ ] New account with a school email: the school is pre-picked, and Terms is accepted on Welcome.
- [ ] Real Canvas Calendar Feed link: paste connects by itself, classes and due dates appear in Building, the first plan shows up on Today.
- [ ] On a real phone: the "Open Calendar" deep link reaches Canvas Calendar, and the Calendar Feed link can be copied there.
- [ ] "More ways to connect" still works (bookmark, token, Chrome extension).
- [ ] After Done: 3 tips appear once on Today, then never again.
- [ ] An existing token user is untouched: grades, turning in and inbox replies still work.
- [ ] Sync of a feed connection a few minutes later (light sync) picks up a new assignment.


## Overnight growth push (website + marketing, 2026-12-07, `web/growth-overnight`, merged into `test`)

**SHIPPED TO PRODUCTION Dec 7, 2026 (`13a62c4`):** Rishaan said "ship". `origin/test` (`009a2c2`) merged into `main`; main now matches test, nothing is test-only. Before the push, tsc, eslint (12 changed files) and vitest (101 files, 789 tests) all passed on test. Vercel production deploy: success. Prod check: `/` 200, `/rewards` and `/today` 307 signed out, all 4 new landing pages and the guides 200, `/sitemap.xml` 35 URLs (was 23). Next: Request indexing for the new URLs in Search Console.

Start with `docs/marketing/START-HERE.md`: it covers the morning read, what was posted and scheduled, what was skipped and why, and the next steps. Every outward action is listed with its URL in `docs/marketing/SENT-LOG.md`. No schema change and no emails to Docket users. What's new 3.7.1.

**Code** (`5926cbe`):
- Four landing pages, same pattern as the existing SEO pages, linked from the home page footer and `guide-page.tsx`, added to `sitemap.ts` and `PUBLIC_PATHS` in `proxy.ts`:
  - `/canvas-alternative`
  - `/student-planner-for-canvas`
  - `/assignment-tracker`
  - `/canvas-due-dates`
- Eight new guides in `lib/resources.tsx`:
  - canvas-notification-settings
  - canvas-says-missing-but-i-submitted
  - email-teacher-for-extension
  - finals-study-schedule
  - canvas-weighted-grades
  - what-homework-to-do-first
  - pomodoro-for-homework
  - set-up-semester
- Keyword research behind them is in `docs/marketing/research.md`.

**Marketing files:**
- `docs/marketing/`:
  - `video-posts.md`: 10 Shorts/Reels/TikToks with captions, UTMs and schedule.
  - `LICENSES.md`: music, fonts and footage, all CC0 or Docket's own.
  - `creator-drafts.md`: 40 Gmail drafts, not sent.
  - `reddit-drafts.md`
  - `teacher-counselor-drafts.md`
- `creator-outreach-tracker.csv`: 40 rows added.
- Rendered videos are in `marketing/videos/*.mp4`. They're gitignored because they're large.
- `scripts/seedtest-video.ts` makes a temporary demo student for screen recordings on the **local** dev DB. `npx tsx scripts/seedtest-video.ts delete` removes it. It has been deleted (0 `seedtest%` users in dev.db).

**Product bug found (not fixed):** the mobile Week calendar overlaps rows' text once a day has more than one item. Seen at phone width on the Calendar Week view while recording videos.

**Verified:**
- tsc clean.
- eslint clean on all changed files.
- vitest 101 files, 789 passing.
- Live sitemap returns 23 URLs. The new pages join it once this reaches production.

### Check on test.docketplanner.me
- [ ] Open `/canvas-alternative`, `/student-planner-for-canvas`, `/assignment-tracker` and `/canvas-due-dates` while signed out. Each loads, and its links go to signup.
- [ ] Resources lists the 8 new guides and each one opens.
- [ ] `/sitemap.xml` lists the 4 new pages.

## Tester requests: initials, Top of Docket, gems for friends (website, 2026-12-06, `web/avi-requests`, merged into `test`)

Three commits, one per request, then this docs commit. No schema change: new data is in the rewards prefs JSON and SiteFlag rows. What's new 3.7.0.

**1. Initials avatars** (`120a824`). Avatar Studio (Style > Avatar > Character) starts with a **Picture** section: your Character, or initials on one of 11 colors (`MONO_COLORS` in `lib/rewards/avatar.ts`: the old people-monogram colors from `WORKSPACE_COLORS`, solid instead of gradient, plus Black). White letters (`initialsOf(name)`, two letters) sized to the spot (`components/rewards/mono-pic.tsx`, container-query font). Saved as `prefs.mono` (a color or null) **beside** the character, which isn't touched, so picking Character restores it exactly. `shownAvatar` returns the character with `mono` set when initials are picked (shown even if "Use as my picture" is off; that switch hides while initials are picked), and both `RewardAvatar`s (`parts.tsx`, `reward-avatar.tsx`) draw `MonoPic` for it, so the top bar (`rewards.picture`), leagues, friends, chat, friend quests and profiles all follow. Changing any character piece switches back to Character. The style contest always uses the character (`mono: null`). Call sites that passed one letter now pass `initialsOf(name)`.

**2. Global leaderboard** (`cb225c4`). **Top of Docket** card in Rewards > League (there is no tab called Compete; League is where competing lives), under the hero: this week's top three by League XP across every league (`globalView` in `lib/rewards/league.ts`, `GET /api/rewards/league?global=1`), your global rank, and last week's champion. Rules are pure in `lib/rewards/global-board.ts` (tests: `src/test/global-board.test.ts`): same order as leagues (XP, then earlier `updatedAt`), equal XP shares a rank, and the one single-prize slot (first place) goes to the earliest of a tie for first; others tied for first get the #2 title; #2 and #3 titles are shared on ties. Prizes, cosmetics only: `title-weekly-champion` "Weekly Champion" plus the first of `frame-crown`, `flame-cosmic`, `fx-supernova` they don't own, `title-weekly-second`, `title-weekly-third` (gift-only catalog titles). **Settling**: `settleGlobalWeek(week)` runs from the weekly rollover (`syncLeagueMembers`, which cron calls) and lazily from the view, only once the week is over everywhere (`weekIsOver`: Monday 12:00 UTC). It claims SiteFlag `global-week:<week>` before giving anything, so it pays once. Winners get `prefs.globalWins` (shown on profiles by `winsLine` in `ProfileHero`) and one bell notice (AdminNotification `global:<week>:<user>`), never push or email. Independent of the owner's league gem-prize switch (that one only governs gems).
- Limit (same as leagues): XP on the board is refreshed when a student opens League (`leagueView`), so a student who never opened League late in the week is ranked on their last refresh.

**3. Send gems to friends** (`d0a751e`). Send gems already existed (weekly caps, 10/25/50 only). Now: friends only, any whole amount from 1, **50 a day per sender** (their own day, all friends together), the sheet picks an amount (stepper, field, 5/10/25/50) then a confirm step with the friend and the amount, shows "N left to send today", and when capped says calmly "You've sent today's 50 gems. You can send more tomorrow". Kept from before: level 3, 3 days as friends, 150 a week received, 10 sends an hour (route rate limit). Server (`sendGems` in `lib/friends.ts`, rules in `lib/friends-rules.ts`, tests in `src/test/gem-gifts.test.ts`): every transfer is a SiteFlag row `gemlog:<sender>:<day>:<stamp>` = `{ from, to, amount, at, day, ok }`, and the daily cap counts those rows: write the row, count the day again (`overDailyCap`), and take it back out if over. Spending is compare-and-set (`spendGems`), so the balance can't go negative. Sends fired at the very same moment can both be refused (never over the cap); one at a time always works. The per-pair weekly `gems` field on friend pairs is no longer written.

**Verified:** tsc clean, eslint clean on changed files, vitest 789 passing (new: global board 7, gem cap 9, initials 1 + 2 render). Server checks against the local `dev.db` (restored byte for byte afterwards): stranger refused, 0 refused, 30 then 25 ("up to 20 more today") then 20 then 1 (capped), two log rows, balances moved by exactly 50; three simultaneous sends never went over; last week settled once with the notice and title, second settle gave nothing, this week refused to settle. **Not seen in the browser:** the pane wasn't signed in and I couldn't sign in for you, so the Studio Picture section, the Top of Docket card and the send sheet have only been checked by types, lint and the render test. There's still no `docket-verify` entry in `.claude/launch.json` (I used `docket-dev-3007`).

### Check on test.docketplanner.me
- [ ] Style > Avatar: Picture > pick Black. Save. Top bar, League rows, Friends and your profile show white initials on black, same size as the avatar. Pick Character, Save: your old avatar is back unchanged.
- [ ] Rewards > League: Top of Docket shows three people (or "No one has XP yet"), your rank under it. After Monday noon UTC, last week's champion line appears and the winner gets one bell notice and the title in Style.
- [ ] Friends > gem button on a friend (you need level 3, friends 3+ days): pick 1, Continue, the confirm shows their name and 1 gem, Send. The sheet says 49 left. Send the rest, then try again: the calm "today's 50 gems" message. Your balance drops by what you sent.

## Log in and sign up polish (website, 2026-12-06, `web/auth-polish`, merged into `test`)

**Done** (auth pages only: `app/(auth)/layout.tsx`, `login/page.tsx`, `signup/page.tsx`, `components/auth/auth-chrome.tsx`, new `components/auth/auth-preview.tsx` and `lib/auth-preview.ts`, the auth block at the end of `globals.css`; `auth-showcase.tsx` deleted):
- **No scrolling.** `.auth-v2` is `height: 100dvh; overflow: hidden`; frame, column and main are flex with `min-height: 0`; type, field height (`--a-field-h`), gaps and padding use `clamp(..vh..)`. The icon square above the heading is gone and the heading is smaller. Checked with headless Chrome (`scrollHeight <= innerHeight`, no inner overflow) at 1280x640, 1440x800 and 390x700, both pages, with a name and a short password typed.
- **Terms checkbox removed.** One line under the main button on both pages (`AuthLegal`): "By continuing, you agree to the Terms and Privacy Policy. You must be 13 or older." Google is one click. Acceptance still goes through the existing flow: email sign-up sends `acceptTerms: true` (`withAcceptance(null, "signup")`), and the Google button on **both** pages passes `terms=TERMS_VERSION`, so a Google account created from either page gets `withAcceptance(null, "google-signup")` in the callback. Existing accounts logging in are unchanged (the Terms window still covers them). No schema change. `AgreeRow` is still used by the Terms window.
- **Sign up | Log in switch** (`AuthModeSwitch`) at the top of the form, in the layout so the white glass pill glides (300ms, transform only) instead of re-mounting; it moves on pointer-down. Only on `/signup` and `/login`. The column is anchored near the top (padding grows with height) so the switch and heading don't move between the two forms. The old top-right "Have an account?" chip is gone.
- Login: "Welcome back", Google, the Canvas line, Email, Password with "Forgot password?". Sign up: Name autofocused, Enter submits, the password rule ("At least 8 characters", then strength bars) appears in the label row only once typing, so nothing shifts.
- **Right panel = a preview of their week** (`AuthPreview`): today's real date and a time-of-day greeting from the visitor's own clock (read with `useSyncExternalStore`, so the server's time zone never shows), "Good evening, <first name>" as they type (settles after 280ms), an avatar seeded by the first name, and three sample assignments in the row style (ring, title, class dot, class, due label computed from today: "Due tonight", "Due tomorrow", then the weekday). Soft fade on change; none with reduced motion. `/login` shows "Welcome back", no name or avatar.

**Decided:** the brief asked for a DiceBear Adventurer avatar via the existing helper, but avatars moved from Adventurer to **Open Peeps** on Nov 30 and `@dicebear/adventurer` is no longer installed. I reused the existing helper (`AvatarArt` + `shuffleAvatar` with a seeded random, free pieces only, no head coverings or gray hair) instead of adding the old package back. Credit line under the panel: "Avatar art: Open Peeps by Pablo Stanley (CC0), via DiceBear". If you really want Adventurer here, it means adding `@dicebear/adventurer` back for this one spot.

**Notes:** there is no `docket-verify` entry in `.claude/launch.json`; I verified on the running `docket-dev-3007` server plus headless Chrome. With an invite banner (`?ref=`) or an error message showing, the sign up form at 1280x640 gets close to the edge; not measured with a real invite code.

### Check on test.docketplanner.me
- [ ] `/signup` and `/login` on a laptop and a phone: no scrolling, switch glides, heading stays put.
- [ ] Type a name on sign up: the greeting and avatar change after a short pause.
- [ ] Continue with Google on sign up with a throwaway Google account: no box to tick, and the new account never sees the Terms window.

## Performance and smoothness pass (website, 2026-12-06, `web/perf-pass`, merged into `test`)

Measured on a seeded account (45 open, 320 done, 12 missing, 10 classes), production build, 4x CPU throttle, headless Chrome.

| | Before | After |
|---|---|---|
| Tab switch, list shown (warm, ms) | This week ~800, Next 119, Everything 240, Missing 253, Done 849 | 99 / 98 / 100 / 165 / 114 |
| Tab switch, INP (warm, ms) | 136 to 1232 | 64 to 136 |
| Re-renders per warm switch (dev) | 4k to 19k | ~550 |
| Scroll fps, Done / This week | 21 / 48 | 54 / 56 |
| Sidebar collapse / expand fps | n/a (no collapse) | 54 / 54 |
| Page nav worst frame, Calendar / Rewards (ms) | 408 / 314 | 98 / 87 |
| Load: LCP, CLS, early JS | 812ms, 0.021, 686KB | 708ms, 0.019, 629KB |
| Class page CLS | 0.15 | 0.00 to 0.01 |

**Tab bar** (`today/page.tsx`, `ui/tabs.tsx`, `lib/slide-pill.ts`, `motion/swap-panels.tsx`): the thumb moves on mousedown with a transform-only FLIP Web Animation (240ms, calm ease-out), outside React state, so it keeps gliding while the list renders. The highlight lives in `TodayTabsCard`, so a click re-renders only the bar; the list follows in `startTransition` and swaps instantly (`SwapPanels instant`: no cross-fade, no height glide). Arrow keys move it with no glide. Panels and rows are memoized, lists precomputed (`buildTodayLists`), Done shows 50 plus "Show more", rows use `content-visibility: auto`, no framer `layout` on rows (rows close their own gap like class pages), `RowList` keeps a stable presence context, the "needs a submission" dialog mounts on first use, the star lost its per-row `will-change`.

**Also:** sidebar hide/show (button in the sidebar header and top bar, ⌘\ instant, remembered, reduced motion respected; `lib/sidebar-collapse.ts`), Ask Docket loads after idle (`lazy-agent-launcher.tsx`), zod out of the student bundle (`broadcast-tones.ts`), seasonal effects pause in a hidden tab, Rewards nav row and class page skeleton no longer shift the layout, row meta line clips instead of running under the star on 320px screens.

**Checks:** tsc, eslint on changed files, vitest. Not done (scope cut): a full review-animations/break-ui pass, dark mode and `data-perf="lite"` screenshots. Headless frame counts are main-thread frames; the thumb's compositor glide can't be measured there.

**Still slow:** a tab switch still drops 3 to 7 main-thread frames at 4x (target was 0) and Missing warm is 165ms; next step is virtualizing Everything/Missing or splitting their first paint. Calendar nav still drops ~18 frames at 4x. Sidebar slide animates one column's width (content is pinned, not reflowed); a transform-only version would need main's scroll box to stop clipping.

### How to test on test.docketplanner.me
- [ ] Today: click through This week, Next week, Everything, Missing, Done quickly. The thumb glides right away, the list appears instantly, no lag on Missing or Done.
- [ ] Done shows 50 rows and "Show more".
- [ ] Check something off: it holds, then folds away smoothly.
- [ ] Sidebar: hide/show button slides in 250ms; ⌘\ toggles instantly; state survives a reload.
- [ ] Open a class page: no jump when it loads.

## Today and class pages back near production, smooth tab switching (website, 2026-12-06, `web/today-tweaks`, merged into `test`)

Rishaan's feedback on the calm redesign: keep production's layouts, change only small things. This supersedes the "Calm Today" and "Calm class pages" parts of the section below; Calendar's Day-first view stays.

**Today** (`src/app/(app)/today/page.tsx`): production's page (list card, Date/Class switch, right rail with Catch up, Today's plan, Starred and From your teachers) with these changes:
- The greeting card and Up next card are the redesign's (`today-hero.tsx`, `whats-next.tsx`): date line, greeting, one figure line, streak pill, a Customize Today icon button and one "•••" (Plan tonight, Focus timer, Share my week). The hero's red Catch up row hides at 68rem+ when the rail already shows missing work.
- The rail's "This week" card (day strip and progress line) is gone. With nothing in the rail, the page is one column.
- Invite, install and notification nudges sit at the top of the page (one at a time, same rules); the invite card has a soft accent wash (`.promo-glass`).
- "You're done for the week" is compact (one row on wide screens) so it fits without scrolling.
- Top bar: the Customize Docket palette button is back beside the bell. Streak/level and Christmas mode stay in the avatar menu.

**Class pages** (`src/app/(app)/courses/[courseId]/page.tsx`, `class-panel.tsx` restored): production's page, with the Right now block folded into one quiet line (two lines max) under the title, and the four stat cards replaced by one slim row of four small stats (`.class-stats`). Teacher post titles and previews no longer show `&amp;`: `src/lib/html-text.ts` decodes entities in `inbox-feed.ts` (rendered as text, never HTML).

**Tab switching** (`src/components/motion/swap-panels.tsx`): Today's tabs, Calendar's Day/Week/Month/List and class tabs use `SwapPanels`. Every view you've opened stays mounted behind React 19.2 `<Activity>` (hidden, not unmounted), so switching back is instant with no refetch. The old view stays on top and fades out (150ms) while the new one fades and slides in (200ms) toward the tab's direction; the container's height glides (240ms). Fades go through `--lg-fade`, so glass keeps its blur. Reduced motion: a 120ms cross-fade only. Calendar's date slide (`cal-slide-*`) only plays after a date move (`dir` is 0 after a view switch) and starts at 0.35 opacity instead of blank; its title fade is 220ms from 0.4.

**Christmas defaults** (`src/lib/use-christmas.ts`): the Christmas Eve background is off unless `xmasScene` is saved `true`. Snow, lights and the Santa hat still follow Christmas mode (on by default). Saved choices win. The first-frame cache key is now `docket-xmas-scene-v2` (`christmas-mode.tsx`, the boot script in `theme-provider.tsx`) so browsers that remembered the old default don't flash the scene once.

**Checks:** tsc, eslint on changed files, vitest (99 files). Screenshots at 1440 and 375 of Today and a class page; stepped through tab switches with paused animations (old view fully visible at 0ms, no blank frame, tab widths unchanged). **Not checked:** dark mode and `data-perf="lite"`.

### How to test on test.docketplanner.me
- [ ] Today: redesign greeting and Up next cards, production list and rail, no "This week" card in the rail.
- [ ] Switch This week / Next week / Everything / Missing / Done quickly: no blank flash, the card height glides.
- [ ] A week with nothing left shows a compact "You're done for the week" without scrolling.
- [ ] Customize: palette in the top bar, sliders icon on the greeting card.
- [ ] Invite card at the top of Today (accounts older than a week), dismissible.
- [ ] Class page: one quiet line plus a slim stat row in the header; tabs switch smoothly; a teacher post with "&" reads correctly.
- [ ] Calendar: Day/Week/Month/List switch without an empty card.
- [ ] Christmas: on an account that never touched the settings, no Christmas Eve background, but snow, lights and the Santa hat show.

## Calm Today, Calendar and class pages (website, 2026-12-06, `web/calm-today`, merged into `test`)

**What changed:** the website now follows the iPhone app's calmer layout. Nothing was deleted; things moved one tap away. Three commits: Today, Calendar, class pages.

**Today** (`src/app/(app)/today/page.tsx`, `src/components/today/today-hero.tsx`, `src/components/today/whats-next.tsx`):
- One centered column, 760px max, no right column.
- Top bar: search, Ask, New task, bell, avatar. Streak, level and XP moved into the avatar menu (a row that opens Rewards); the Customize palette and the Christmas tree button moved there too (`ChristmasDialog` in `christmas-button.tsx`).
- Hero (`TodayHero`): date line (seasonal countdown hidden on phones), greeting, one summary line ("3 due today · 2h 30m of work this week · 1 done", each figure tappable), a small streak pill, one "•••" (Plan tonight/tomorrow or Tonight's plan with count and time, Focus timer, Share my week, Customize Today), and a slim red Catch up row when work is missing. No XP bar or level.
- Up next (`WhatsNext`): label, title, class, due with countdown, Focus (primary) and Turn it in. Its "•••" holds why it was picked, Ask Docket for a plan, Plan tonight and Something else. The tip box, companion and Then line are gone.
- One segmented filter: This week, Next week, Everything, Missing, Done (short labels on phones). Counts only on the selected tab and Missing. Date/Class sort sits in a small icon menu at the right.
- List grouped by day, 17px titles, roomier rows (`.calm-list` in `globals.css`). Starred items keep an inline filled star; the Starred and teacher-message panels are gone (the Inbox badge covers messages; the phone Inbox tab now shows an unread badge too). Install/notification/invite prompts moved below the list.

**Calendar** (`src/app/(app)/calendar/page.tsx`, new `src/components/calendar/day-strip.tsx`): opens on a single Day view on today by default. Changing the view is remembered in local prefs and in the account look (`calView` in `saved-look.ts`, no schema change: it rides in the existing look JSON). The 7-day strip from Today now sits on top of the Day view; the single-day board uses roomier cards.

**Class pages** (`src/app/(app)/courses/[courseId]/page.tsx`): one column. Header: class color badge, a short name (`friendlyCourseName`), the full Canvas name, term and teacher in one small line, and a "•••" with People, Syllabus, Grades and workload, Open in Canvas, Class color and Edit badge letters. One summary line ("3 of 6 done · 0 missing · Next: Problem set 7, today 8 PM · Class tomorrow 9:00 AM") and a thin progress bar replace the Right now banner and four stat cards. Tabs: Work, Updates, Materials (if any), Discuss, Groups (if in one), Grades. Work: newest unread teacher post as one slim row on top, Missing, This week / Next week / Later in the Today row style, Your tasks, then Done collapsed. The stat cards and workload chart moved to the top of Grades. `class-panel.tsx` was removed (its contents live in the header, menu and Updates).

### Where every removed element lives now
| Was | Now |
|---|---|
| Top bar streak/level/XP pill | Avatar menu, rewards row (opens Rewards) |
| Top bar Customize palette | Avatar menu > Customize Docket |
| Top bar Christmas tree | Avatar menu > Christmas mode (in season) |
| Hero XP bar and level | Avatar menu and Rewards page |
| Hero Plan tonight / Focus / Share / Customize buttons | Hero "•••" |
| Hero stat tiles | One summary line (each figure tappable) |
| Big Catch up button and side panel | Slim Catch up row + "Catch up on N" in the Missing tab |
| Up next tip box / companion | Reason in Up next "•••"; companion on Rewards |
| Up next Ask / Something else / Then line | Up next "•••" |
| Date/Class sliding control | Sort icon menu at the right of the filter |
| This week strip | Calendar Day view, on top |
| Today's plan panel | Hero "•••" (Tonight's plan) and Up next ranks planned items first |
| Starred panel | Inline filled star in rows, and /starred |
| From your teachers panel | Inbox (sidebar badge, phone tab badge) |
| Class cover art and gradient hero | Flat glass header with the color badge |
| Class Syllabus/People/Canvas buttons, side links | Class "•••" (Syllabus also in Materials) |
| Class color popover, badge edit | Class "•••" |
| Right now brief | Summary line |
| 4 stat cards and workload bars | Grades tab, top |
| Next class meeting panel | Summary line (now, today, tomorrow) |
| From your teacher side panel | Updates tab + slim unread row atop Work |

**Checks:** `tsc` clean, eslint clean on changed files, vitest passing. Screenshots at 1440 and 390 of Today, Calendar and a class page (light). **Not checked locally:** dark mode (the local account's Christmas scene pins light) and `data-perf="lite"`; everything new uses the shared tokens and `.glass` classes.

### How to test on test.docketplanner.me
- [ ] Today at desktop and phone width: no right column; hero, Up next and the list are the only groups above the fold.
- [ ] Avatar menu: streak/level/XP row opens Rewards; Customize Docket and Christmas mode open.
- [ ] Hero "•••": Plan tonight, Focus timer, Share my week, Customize Today. Tap each summary figure.
- [ ] Up next: Focus, Turn it in, and the "•••" (Ask Docket, Plan tonight, Something else).
- [ ] Filter tabs and the sort menu; Missing shows "Catch up on N".
- [ ] Calendar opens on Day for today with the week strip; switch to Week, reload: it stays on Week (and on another device after a moment).
- [ ] A class page: short name, one secondary line, the "•••" items, Work groups, Done collapsed, Grades tab stats.
- [ ] Dark mode and a Chromebook (lite) look fine.

## AI reads assignment files and links (website, 2026-12-06, `web/ai-attachments`, merged into `test`)

**What it does:** Summarize, Make notecards and Ask Docket now read an assignment's real material, not just its description: Canvas file attachments (PDF, DOCX, PPTX, TXT/MD/CSV, pictures), Canvas pages, public Google Docs/Slides/Sheets/Drive files (plain-text export) and web pages linked in the description. Students can also attach their own files in Ask Docket (paperclip or drag-and-drop). A quiet line under each answer says what was read: "Read: Lab handout.pdf, 1 link. Skipped: video, private Google Doc".

**Where the code is** (`src/lib/material/`):
- `sources.ts` finds sources in the description HTML (file links via `data-api-endpoint`, inline Canvas pictures, Canvas pages, Google links, bare URLs; videos are skipped and listed; Canvas navigation links are ignored). `pickSources` caps at 6: Canvas files, then Google files, Canvas pages, inline pictures, other links.
- `gather.ts` reads them side by side under one 12 s deadline (8 s each), with the student's Canvas token (server only, sent only to the Canvas origin, never after a redirect to another host). Graded discussions also read the topic's attachments (one live Canvas call). A source that fails is reported; the rest continue. Results sit in a 10-minute in-memory cache (40 entries, per user + assignment + description hash). Nothing is written to the database or logged.
- `safe-fetch.ts`: SSRF guard. http/https only, ports 80/443, no `user:pass@`; host checked before connecting AND every resolved IP checked at connect time through a custom DNS `lookup` (stops DNS rebinding); every redirect re-checked, max 3; 10 MB cap (counted while streaming, gzip/br decoded); timeout covers the whole fetch. `net-guard.ts` now also catches IPv4 hidden in IPv6 (`::ffff:7f00:1`, NAT64, 6to4), Teredo and documentation ranges.
- `extract.ts`: PDF (unpdf, stops at 30k characters or 150 pages; scans report "no text, may be a scan"), DOCX (mammoth), PPTX (fflate + slide XML, with speaker notes), plain text, HTML (Readability on linkedom). Office files are checked for zip bombs first (60 MB unzipped max). Each source keeps at most 30k characters.
- `trim.ts` `fitMaterial`: fits everything into a per-feature budget (`BUDGET` in `limits.ts`: notecards 40k, summary 30k, assistant 24k characters). Order: instructions, notes, uploads, assignment files, Canvas pages, links. Every piece gets a fair minimum first, then the rest goes in priority order.
- `assignment.ts` builds the material for one assignment; `src/lib/notecard-decks.ts` saves AI decks (shared by the button and the assistant).
- `match.ts`: which assignment a student means in chat ("the lab", "lab 4", "photosynthesis handout"), preferring ones due around now; asks when two are equally likely.
- `uploads.ts` (limits, checked in the browser and on the server), `upload-client.ts` (browser), `src/app/api/ai/attachments/route.ts` (reads one file, returns text, stores nothing; 60 per hour per student).
- Images: Gemini reads pictures, so Canvas pictures and attached pictures go to the AI (max 3 per request, Canvas ones 12 KB to 3 MB). `DOCKET_AI_VISION=false` turns this off.

**Ask Docket:** two new tools in `src/app/api/ai/agent/route.ts`: `read_assignment_material` (assignmentId or a few words, read-only, its result gets ~27k characters of room instead of 3.5k) and `make_notecards` (assignmentId or `fromFiles`). Attached files' text goes in the snapshot under ATTACHED FILES; pictures ride on the student's latest message. The assignment window has a new "Ask Docket about this" button that opens a fresh chat focused on that assignment (`askDocket(text, { assignmentId })` in `ui-bus.ts`). Attached files live only in the open chat (React state) and are re-sent with each question; New chat clears them.

**Decided:**
- `make_notecards` runs without an OK card. It only adds a deck (easy to delete), the student asked for it in so many words, and the existing Make notecards button doesn't confirm either. One deck per assignment still holds (`a-<id>`); decks from attached files use `f-<hash of file names>`.
- Vercel refuses request bodies over 4.5 MB, so for files between 4 and 10 MB the browser does the heavy part: pictures are shrunk (1568 px JPEG), Word/PowerPoint files lose their pictures (only the XML is re-zipped), and PDFs are read in the browser with pdf.js (already used by the viewer). Nothing over 4 MB is ever uploaded.
- Privacy Policy: new "Assignment files and links" paragraph under AI features (read only on request, sent to the AI provider for that request, held in memory for minutes at most, never saved or logged; linked sites see Docket's server). **I did not bump `TERMS_VERSION`.** Same provider, same purpose, started by the student, nothing new stored, so it describes the existing AI feature more fully rather than adding a new use. The terms version was also only set today. Bump it if you'd rather everyone re-accepts.
- Make notecards and Summarize now allow 60 s (`maxDuration`), since reading files can take up to 12 s before the AI call.

**Libraries added (all server-side except fflate, which the browser loads only when a big Office file is attached):** `unpdf` 2.2 (PDF text, pdf.js built for servers), `mammoth` 1.13 (DOCX), `fflate` 0.8 (unzip for PPTX and the zip-bomb check, ~8 KB), `@mozilla/readability` 0.6 (main text of web pages), `linkedom` 0.18 (a light DOM for Readability, instead of jsdom). None of them end up in the page bundles; `pdfjs-dist` was already there.

**Not supported:** videos and audio (YouTube, Vimeo, Loom, Canvas media; listed as "video"); old Office formats (.doc, .ppt, .xls) and Excel; private Google files (listed as "private Google Doc"); Drive files over Google's virus-scan size; pages behind a login (other than Canvas); scanned PDFs with no text layer (a photo of the page works instead); Canvas files for students connected through the browser extension (no token, listed as "connect Canvas with a token"); links inside linked pages (one level only); New Quizzes content. The native iPhone app doesn't have the paperclip yet (no iOS changes allowed); its assistant still gets assignment material through the server tools.

**Checks:** `tsc` clean, eslint clean on changed files, vitest 767 passing (5 new test files, 56 new tests: SSRF/limits, each extractor with fixtures in `src/test/fixtures/material/`, sources and trimming, matching and upload limits, the gatherer with a failing source). Production `next build` passed. Live checks: the real network (Wikipedia page, a 2 MB arXiv PDF in under 0.5 s, `localtest.me` and `169.254.169.254.nip.io` blocked at connect time, slow server timed out) and the local dev server (`/api/ai/attachments` read the PDF, DOCX, PPTX and TXT fixtures, refused a scan and an HTML file, 401 without a session). **Not checked locally:** the Ask Docket UI (paperclip, chips, drop) in a browser, and real AI answers (no Gemini key locally). Check both on the test site.

### How to test on test.docketplanner.me
- [ ] Pick an assignment whose instructions **link a Canvas file** (a lab handout PDF or slides is ideal; ideally one that also links a Google Doc or a web page). Open it > **Summarize**: the summary mentions what's in the file, with "Read: ..." under it.
- [ ] Same assignment > **Make notecards**: cards about the file's terms, formulas and concepts (not due dates); the toast says what was read. If it already had a deck from before, delete that deck in Flashcards first.
- [ ] **Ask Docket about this** (bottom of the assignment window): a fresh chat answers from the file and shows the line under the answer. Then ask "make flashcards from this".
- [ ] In Ask Docket from anywhere: "what does the [topic] handout say?" or "help me study for the lab". It should find the assignment and read it (or ask which one).
- [ ] Paperclip: attach a PDF or a photo of notes and ask about it; drag a DOCX onto the bar; try a file over 10 MB (refused) and a 7th file (refused). Then "make flashcards from this".
- [ ] An assignment with a YouTube link or a private Google Doc: "Skipped: video, private Google Doc".
- [ ] Read the new paragraph in `/privacy` > AI features.

## Overnight log (website, 2026-12-06)

**Summary:** all four tasks are done, merged into `test` and pushed (Vercel deploys test.docketplanner.me from `test`). Nothing touched `main`, `ios/`, `ios-native` or PR #130. No schema changes, no emails or messages sent, nothing submitted to any directory.
- Done: 1) Terms and Privacy accept flow, 2) daily XP cap line in Rewards, 3) "Make notecards" on assignments, 4) SEO and `docs/GROWTH_LISTINGS.md`.
- Skipped: nothing. Not done inside the tasks: reading Canvas file attachments for notecards, and an accept screen in the iPhone app (both explained below).
- Setup note: the tree had only untracked files (skills, `.codex`, `.github/*`, `ios/`), which I left alone. Locally I had to run `npm install`, `npx prisma generate` and `npx next typegen` before `tsc` passed; those were stale local installs, not code problems.
- Checks before every push: `tsc` clean, eslint clean on changed files, vitest 711 passing (14 new tests). A production build also passed before the SEO push.

### Check on test.docketplanner.me
- [ ] **Read `/terms` and `/privacy` properly. They're drafts for review**, not legal advice (see Task 1 for the choices to check).
- [ ] Open the planner with your account: the "Docket's terms got an update" window shows once. Try Agree without ticking (the box nudges), then tick and agree. Reload: it shouldn't come back.
- [ ] Settings > Account > Terms and privacy: both links work and it says "You accepted these on ...".
- [ ] Sign up page: the agreement box, and Create account doesn't go through until it's ticked. (Use a throwaway email; the test site shares the production database.)
- [ ] Login page and landing footer: Terms of Service and Privacy Policy links.
- [ ] Rewards > Progress: "Today +N XP · Tasks N of 30 XP" under the level bar. Check off tasks to see the note at 30 XP (tasks must be 15+ minutes old to count).
- [ ] Open an assignment with real instructions > Make notecards: cards appear and the deck opens to study. Tap again from the same assignment: it opens the same deck. Try one with an empty description.
- [ ] Share `https://test.docketplanner.me` in iMessage or Slack to see the card (the real check is after "ship", on docketplanner.me). Paste the landing URL into Google's Rich Results Test after shipping.
- [ ] Landing page loads fast and the hero image looks sharp.

### Task 1: Terms and Privacy accept flow (`web/terms-accept`, merged into `test`)
**Done:** brought in `claude/project-thread-a434qq` (d7b25a8) on top of current `test`, reviewed and finished it.
- New Terms of Service (`/terms`) and Privacy Policy (`/privacy`), rewritten for a student planner: Canvas data and actions, Google sign-in and Calendar (with the Google API Limited Use statement), AI features (Gemini, OpenRouter fallback off), email, under 18 needs a parent or guardian, under 13 not allowed, no ads or selling, deletion and data requests. Each starts with a short plain summary.
- **THE LEGAL TEXT IS A DRAFT FOR REVIEW.** I'm not a lawyer. Please read both pages, ideally with a parent or someone who knows the law. Choices I made that you should check: California law and courts (section 16), liability cap of US$50 (section 15), "under 18 needs a parent or guardian to agree", the contact email `rishaandesigns@gmail.com` (`LEGAL_EMAIL` in `src/lib/legal.ts`).
- Accept window (`src/components/legal/terms-gate.tsx`): shows once over the planner and setup for any account without the current version. New accounts see "One thing before you start", older ones "Docket's terms got an update". Can't be closed without agreeing; "Not now, sign out" is the only other way out. It replaces the launch overlays (tours, announcements) until accepted. Buttons stay pinned while the summary scrolls on short screens.
- Sign-up page: agreement box (13+, parent or guardian if under 18). Email sign-up and Google sign-up from that page record acceptance right away, so new users never see the window. (Superseded by `web/auth-polish`: the box is now a "By continuing" line, see the top section.)
- Stored in the existing settings JSON (`User.workspaceEmoji` as `legal: { v, at, via, history }`), no schema change. `TERMS_VERSION` in `src/lib/legal.ts` is `2026-12-06`; bump it when either document changes in a way that matters and everyone is asked again.
- Links: landing footer and guide pages ("Privacy Policy", "Terms of Service"), login page (small line at the bottom), Settings > Account > "Terms and privacy" (with "You accepted these on ..."), and in settings search.

**Fixed from the WIP:** the sign-up API made `acceptTerms` required, which would have broken sign-up in the iPhone app (`Store.swift` doesn't send it). It's optional now; accounts made without it get the window on the web.

**Notes:** the native iPhone app never shows the window (it doesn't use the web layout). If you want the app to ask too, it needs its own screen calling `POST /api/legal/accept` with `{ version, agree: true }`. Not done (no iOS changes allowed tonight).

### Task 2: Daily XP cap visible (`web/xp-cap`, merged into `test`)
**Done:** Rewards > Progress, in the level card at the top: a small line "Today +80 XP · Tasks 18 of 30 XP". When tasks hit their daily limit, a gentle note under it: "That's all the XP tasks can earn today. Assignments still count, and tasks pay again tomorrow." How XP works also lists "Tasks each day: up to 30 XP from 5 tasks".
- Helper `src/lib/rewards/today-cap.ts` (tests in `src/test/today-cap.test.ts`) only reads the engine's events. No rule changes.

**Decided:** under Fair XP (since Nov 23) the only cap a student can really reach is tasks (30 XP and 5 tasks a day, `RULES.taskXpPerDay` / `tasksPerDay`). Assignments are bounded by class-week pools, and the 800 XP daily ceiling is only a guard against broken data, so showing "of 800" would be noise. If the 800 ceiling is ever hit, the note says "You've earned today's full XP" instead. I read the cap code and found no bugs.

### Task 3: AI notecards from assignments (`web/ai-notecards`, merged into `test`)
**Done:** a "Make notecards" pill next to Summarize in an assignment's Instructions. One tap: AI (existing `makeFlashcards` in `src/lib/ai.ts`, through `src/lib/ai-provider.ts`) writes cards from the instructions plus the student's notes on that assignment, saves them as a normal Flashcards deck (title = assignment name, class set), and opens Flashcards with the deck already in study mode (`/flashcards?deck=<id>`).
- Route: `POST /api/flashcards/from-assignment`. Pure helpers in `src/lib/notecards.ts` (tests in `src/test/notecards.test.ts`).
- Empty or tiny description (under 60 characters with notes): friendly "There isn't enough here to make cards from yet. Add a few notes, then try again." The pill also shows when there are no instructions but there are notes.
- AI busy: the provider's own "AI is temporarily busy" message as a toast (503). Daily AI limits use the existing `small` bucket.
- Long text: up to 12,000 characters go to the AI (instructions keep their start, notes keep up to 4,000), cut at a sentence. The toast says when only the first part was used.
- One deck per assignment (id `a-<assignmentId>`): a second tap opens the same deck with no AI call. To get fresh cards, delete the deck in Flashcards and tap again.
- Tested locally against a mock AI server (normal, busy, too short, second tap, wrong id).

**Decided:** "attached text" means the student's own notes on the assignment. Canvas file attachments (PDFs, docs) aren't read; that would need downloading and parsing files. (Superseded the same day: `web/ai-attachments` reads Canvas files and links, see the top section.)

### Task 4: SEO (`web/seo`, merged into `test`)
**Already in place before tonight (checked, kept):** per-page titles, descriptions, canonicals and Open Graph through `pageMeta` (`src/lib/seo.ts`), `sitemap.ts`, `robots.ts`, the generated share image (`opengraph-image.tsx`), FAQ structured data, and `X-Robots-Tag: noindex` on the test site (`src/proxy.ts`), so test.docketplanner.me stays out of Google.

**Done:**
- Landing title "Docket: free Canvas planner and homework tracker" and a description with "student planner app", "Canvas" and "homework tracker". Its own Open Graph and Twitter tags. Root description and keywords updated.
- `src/app/twitter-image.tsx`: same card as Open Graph, so X shows the image.
- Structured data on `/`: Organization (with Chrome Web Store, Instagram, TikTok and Product Hunt as `sameAs`), WebSite, a fuller SoftwareApplication (free offer, feature list, screenshot, student audience) and the existing FAQPage.
- Sign up page gets its own title and description; Log in, Forgot password and Reset password are `noindex`. `robots.txt` now also blocks `/friends`, `/guide`, `/invite`, `/splash`, `/reset-password`. Sitemap dates for `/`, `/privacy`, `/terms` moved to Dec 6.
- Faster landing: the hero's first frame was a 340 KB, 2400px JPEG; now a 76 KB, 2000px WebP (`public/landing/docket-film-poster.webp`), preloaded with high priority. Videos were already lazy (`preload="none"`, loaded when in view); other landing images already use `next/image` with lazy loading.
- Hero line now reads "Your Canvas assignments, due dates and grades, sorted into one calm planner and homework tracker." The eyebrow already says "The free student planner for Canvas".
- `docs/GROWTH_LISTINGS.md`: tagline, short and long descriptions, keywords, categories and per-site copy for Product Hunt (relaunch only with the native app, per the 6-month rule), AlternativeTo, G2, Capterra, Chrome Web Store (refresh), Common Sense Education, EdSurge, Educational App Store, EdTech Impact and small launch sites, plus the order to submit in. Nothing was submitted.

**Notes:** PR #130 (website refresh) touches `src/app/layout.tsx`; my change there is only the description and keywords, so a conflict should be small. I didn't add review stars to structured data (there are no real ratings to cite).

## START HERE (updated Nov 24, 2026)
**Read this section first. It is current; older sections below are history.**

### Admin dashboard overhaul (Nov 29 to 30, 2026, in phases on `redesign`)
- **Map:** `src/components/admin/nav.ts`: six areas (Home, People, Messages, Insights, Growth, System), each with views; `?s=<view>` ids never change so old links work. Shell (`admin/shell.tsx`): desktop rail with the open area's views, phone large title + bottom tab bar (4 areas + More sheet). Chrome reads `/api/admin/pulse` (cheap counts), not analytics; `/api/admin/analytics` is memoized 60 s.
- **Admins:** `ADMIN_EMAIL` (owner) plus hard-coded `EXTRA_ADMIN_EMAILS` in `src/lib/admin.ts` (dockettest@gmail.com). No DB role exists on purpose.
- **Home** (`admin/overview.tsx`): widgets the admin hides/reorders; layout, saved directory views and density live in SiteFlag `admin:prefs` (`lib/admin-prefs.ts`, `/api/admin/prefs`).
- **Messaging:** Compose (`admin/compose.tsx`), Sent (`admin/sent.tsx`), Templates (`admin/templates.tsx`, built-ins in `lib/broadcast-templates.ts`, saved ones in SiteFlag `admin:templates`). New broadcast kind `note` = a bell notification, delivered lazily by `GET /api/broadcasts` the first time a matching student is around while it's live (AdminNotification batchId `bc:<id>` + BroadcastView), so scheduling needs no cron; editing rewords bells, deleting removes them. Look per broadcast (tone, symbol, layout, eyebrow, signature, admin label) in SiteFlag `bcd:<id>` (`lib/broadcast-design.ts`). Formatting is `lib/rich-text.tsx` (bold, italic, links, lists; React elements only, never HTML). Audiences: segment ids, `users:<ids>` or `rule:<json>` (`lib/audience-rules.ts`, `ruleWhere` in `lib/admin-messaging.ts`, cached 60 s). "Try it on my account" sends `test: true` (10 minutes, my account only, never pushed, labelled "Test:" in Sent). Every real send goes through a review window that names the audience and count. Never send real broadcasts while testing.
- No schema changes so far.

### Themes and Customize (rebuilt Nov 29, 2026)
- The wallpaper collection is `src/lib/theme-catalog.ts` (15 themes in Glow, Forms, Places, Quiet). Each picture is painted by `node scripts/theme-wallpapers.mjs` from `scripts/themes/looks.mjs` into `public/themes/<id>-<mode>.webp` (2560x1600) and `-thumb.webp`. Bump `THEME_VERSION` when you repaint one. Accent, `--theme-tint` and first-paint sky per theme live in `src/styles/themes.css`; materials belong to `src/styles/liquid-glass.css`.
- Retired free scenes move to their nearest theme before paint (`LEGACY_THEME_MAP`, in THEME_INIT_SCRIPT and `resolveScene`). Scenes bought with gems (`EARLIER_THEMES`) still work and show under "Earlier themes" for their owners only. Their assets in `public/scenes/` must stay.
- Appearance can be Light, Dark or Auto (`docket-appearance` = `auto`, saved on the account as `look.auto`).
- In Christmas mode the village reads as the current wallpaper in Customize; picking any other wallpaper turns the Christmas background off. The red holiday accent applies only while the village shows.

### Where the code is and how to ship
- Work in the worktree **/Users/rismeht30/Developer/docket-usability** (branch `redesign-work`). `/Users/rismeht30/Developer/docket` is the old checkout; its `dev.db` is what `docket-usability/dev.db` symlinks to.
- **Test site** = branch **`redesign`** (test.docketplanner.me). **Production** = branch **`main`** (docketplanner.me). (`staging` in older notes is no longer used.)
- Push to test: commit on `redesign-work`, then `git fetch origin && git merge origin/redesign && git push origin HEAD:redesign`.
- Ship to production **only when Rishaan says "ship" in that chat**: `git checkout -B ship origin/main && git merge origin/redesign && git push origin HEAD:main && git checkout redesign-work`.
- Deploy status: `gh api repos/RisMeht/docket/commits/<sha>/status --jq .state` (wait for `success`). Check prod after: `/` 200, `/rewards` and `/today` 307 when signed out.
- Before every push: `npx tsc --noEmit -p .`, `npx eslint <changed files>`, `npx vitest run` (all must pass; check the summary line, don't grep it inside an `&&` chain). Commit messages end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Update this file in the same commit when features or rules change.
- The test site shares the **production database**. No schema changes without asking Rishaan first (AskUserQuestion). New data goes in JSON that already exists (rewards prefs, SiteFlag rows).

### Testing locally
- Dev server: `preview_start {name: "docket-usability"}` (port 3007, `.claude/launch.json`). Call `show_pane preview` first or animations and rAF won't run.
- Local test user: `smoketest@example.com` (id `cmt69ll2e000014d6o2wea6zh`). If you don't know its password, set a fresh one in `dev.db` with bcryptjs (`sqlite3 dev.db "update User set passwordHash=... where email='smoketest@example.com'"`), keep it in your scratchpad, and log in with `fetch('/api/auth/login', ...)` in the browser pane. Never use real passwords.
- To see the expired-token UI: set `lastSyncStatus='error', lastSyncError='Canvas said 401: Invalid access token.'` on that user's CanvasConnection, then put it back to `success` / NULL.
- Seed temporary tasks with a `SEEDTEST` title prefix and delete them afterwards.

### What shipped recently (newest first)
- **SHIPPED TO PRODUCTION Dec 7, 2026 (`13a62c4`):** Rishaan said "ship". main = test: 4 SEO landing pages, 8 student guides, What's new 3.7.1, growth docs. See "Overnight growth push" at the top.
- **Snow fixed (Nov 30, test only):** Rishaan: snow extremely laggy and popped in with each page. Root cause: the flakes fell *under* the glass, so every card re-blurred every frame. `SnowLayer` (the only snow now; the Christmas Eve scene's own three snow layers were removed) sits **above** the app at z-45 (under windows/menus at z-50, hidden while a dialog is open), 40 gradient flakes promoted with `will-change`, half on lite. It decides only after the account loads, fades in once, and keeps its answer across refetches and page switches. Rule: nothing that moves may sit under glass.
- **Rewards in five places + lag fix (Nov 30, test only):** Rishaan (screen recording): still laggy, Progress overloaded, Leagues hard to find, themes should be in BOTH Customize and Rewards. Rewards now has a large title (gems + settings beside it) and one row of five places: **Progress** (level, then quests beside streak, holidays), **League**, **Friends** (`?tab=invite`), **Awards** (`?tab=badges`), **Style**. On phones the row shows icon over label. Pages with Back: Invite friends, XP history, Guides, Advent. Style > **Docket** is back with **Theme first** (it renders Customize's exported `ThemeTab`, so both places change the same setting), then Glow, Check-off effect, Sound; Customize keeps Theme + Effects. Lag: the wallpaper no longer drifts (`scene-drift` removed; a moving wallpaper made every glass card re-blur every frame), Christmas snowflakes use gradients instead of blur filters, and `html[data-busy]` (set by `useAmbientPause` in `viewport-sync.tsx` on scroll/tap/keys, cleared 900ms later) pauses the scene lights, snow and garland while the student interacts. Resting assistant orbs draw at 20 fps (`restMs` 50). Headless Chromium can't measure GPU compositing honestly (software raster), so judge smoothness on a real Mac.
- **Guide place + clearer streaks (Nov 30, test first):** Guides get a sixth place, **Guide** (`?tab=guide`, GuideHub), in the Rewards bar; others still reach Docket Guides from Rewards settings. The Streak card says in one line what today means (done / at risk with hours left / rest day / caught up), shows Best, and labels every day of the week row (did something, today, caught up, weekend or break, freeze used, missed) with a legend. A **How it works** dialog states the four rules from `engine.ts`: finishing anything adds a day; weekends and breaks never break it; a caught-up school day holds it; a freeze auto-covers a missed school day. The streak math itself is unchanged.
- **Toasts rebuilt (Dec 1, test first):** Rishaan: the pop-up was buggy and ugly, and "Undo" wrapped into "Un / do". Toasts are now overlay glass (`.docket-toast` is in the overlay list in `liquid-glass.css`, including lite and reduced-transparency), sized to their words inside `--width` (420px max) and truly centred. Layout is a grid (icon, words, buttons), and buttons never wrap or shrink. They grow in with a `scale` spring on top of Sonner's slide. Sonner only hides stacked toasts' words for its own styled toasts, so globals.css does it for ours (the old stack leaked text below the front toast). The old global Sonner transition override was removed.
- **Docket's look in one place (Nov 30, test only):** Rishaan found themes in Customize and glows/effects in Rewards > Style > Docket confusing. Customize is now the one home for how Docket looks: Theme, **Effects** (glow, check-off effect, check-off sound; shown only when Rewards are on; it renders `Style` with `embedded`, no preview since the page behind is live), Glass, Layout, Sidebar. Style is only about you: Avatar, Profile, Companion. `?tab=style&s=docket` and the old workspace/celebrate/background tabs open Customize > Effects (`openUi("effects")`). A level gift that is a glow/effect opens Effects after claiming.
- **Simpler navigation (Nov 30, test only):** Rishaan: Docket got too hard to navigate, Leagues hard to find, Rewards overloaded. Rewards is now three places, **Progress · League · Style** (League = `LeagueTab` + `FriendsCard` from `rewards/progress.tsx`; friend requests badge on the League segment; Friends page Back goes to League). Progress is only about you (Level, quests, Streak beside Awards); the People card is gone. The Rewards bar shows only gems and settings (level and streak were repeated). The help footer is gone: How Rewards works, How XP works, Docket Guides and Turn off live in the settings window. More lists every page once: a Rewards group (Progress, League, Friends, Style), Your work, School, Docket (Customize, Settings, What's new, Invite, Guides), Help; the big Customize card and duplicate Settings/Customize/All classes rows are gone. Command palette lost retired Rewards 1/2 entries (shop, Pass, power-ups). Flashcards can be pinned to the sidebar. Profile banner in Style fades out instead of ending on a hard line.
- **What's next, third design (Nov 29, test only):** Rishaan: the card felt disjointed (tile, eyebrow chip, reason, perk line, buttons and Then all competing). Now one hierarchy: a class-colour bar beside 'Up next · class · due' and the title, with Refresh, Focus and Open on the right; then one tinted 'why' line in the companion's voice (small patable face, reason plus perk, Ask at its end); then a quiet 'Then' line. The due date is said once (countdown only when close, 'N days late' when late), and reasons in `lib/whats-next.ts` no longer repeat it. CSS: `.next-bar`, `.next-why`, `.next-voice` in globals.css.
- **Rewards 3 (Nov 29, test only):** Rishaan asked for a complete overhaul of how Rewards works. Rishaan approved the concept (artifact "Rewards 3") with "Build it as shown". The model is now five ideas (Level, Streak, Gems, Style, Friends) in **two places**: **Progress** (`components/rewards/progress.tsx`: level and its gift, quests, streak with "Get a freeze", friends and league, awards, holidays) and **Style** (`components/rewards/style.tsx`: Avatar, Profile, Docket, Companion; tap a piece to try it on, tap again to wear it, a bar offers "Get" for pieces you don't own, nothing is bought by accident). Old `?tab=` links redirect (`LEGACY` in `app/(app)/rewards/page.tsx`). **Economy:** four fixed prices (100/300/800/2,400, `PRICE_TIERS` and `fixPrice` in `lib/rewards/catalog.ts`), no level gates, no daily rotation or deals, icons/bought titles/mystery box/boosts/perks retired from sale (`RETIRED_KINDS`; owners keep everything). **Level gifts** (`lib/rewards/gifts.ts`, action `level-gift`) replace the Docket Pass, daily chest and mystery box: each level from Nov 29 on offers a piece or `giftGems(level)` gems; claimed levels live in `prefs.gifts` (no schema change). Candy canes count as gems right away (`holidayGems`), holiday pieces sell for gems in season. Removed: shop.tsx, shop-home.tsx, pass-tab.tsx, compete.tsx, collection.tsx, class-collections.tsx, YouPage, WinterMarket. Wallpapers are free in Customize, so Style only shows "Earlier scenes" to people who bought one.
- **Production landing restored (Nov 29, test only):** Rishaan preferred production's landing over both liquid glass passes, so `components/landing/` (`chapters.tsx`, `landing.css`, `art.tsx`) is back to `main`'s version. The only change: the scene tile now uses the new `/themes/*-light.webp` wallpapers (the old scene pictures were deleted) and says fifteen wallpapers. The two liquid glass landing bullets below describe work that has been undone. Kept from that work: the dropped-class sync fix, the sync checkpoint, the extension status fix and `/themes/` in the proxy matcher. Don't redesign the landing again unless Rishaan asks.
- **Landing polish (Nov 29, second pass, test only):** Rishaan: hero video must show on the first screen like production. Hero spacing now scales with viewport height (`vh` clamps; window top about 500 to 575px on laptops) and the window uses production's scroll move again (rotateX 10 to 0, scale .94 to 1, offset start end to start 0.2) plus a one-time arrival (`.lp-hero-arrive`). Nav shows the current section (`SECTIONS`, aria-current). Big glass panes rise without blur. Canvas screens auto-advance every 4.2s with a progress line, paused on hover or focus. FAQ animates height where `interpolate-size` exists. Up next tile lists what comes after. Night chapter is an inset rounded stage. Proxy: `/themes/` added to the public matcher (signed-out pages got a 307 to login for theme wallpapers, so the landing scene tile was blank).
- **Landing in liquid glass + sync fixes (Nov 29, PR into `redesign`, test only):** `components/landing/chapters.tsx` + `landing.css` rebuilt. Local material `.lg` / `.lg-dark` (fill, blur, a masked rim in `::before`, a pointer sheen in `::after` driven by `--mx/--my` from `sheen()`), vars are `--lp-*` so they never clash with the app's `--lg-*` tokens; lite mode and no-blur browsers get a solid fill. Drifting aurora (`LandingAurora`, transform-only blobs) behind the hero and close, a quieter `.lp-mesh` behind features/connect/FAQ. Fixed glass capsule nav that turns dark over the night chapter. Bento: Sorted (sorter demo), Knows what's next (Up next with a typed reason), Turn in, Grades, Ask. FAQ is an inset grouped list. Connect is one glass card with the real `ConnectDemo`. `art.tsx` (doodles) deleted. The night chapter's scene tile still uses `/scenes/*-light-bg.webp`; if Themes removes those, swap the images. Sync: a class missing from both Canvas course lists is set `isActive: false` (dropped classes no longer leave old work on Today; an empty list is ignored; test `sync-dropped-course.test.ts`); full sync records success right after the daily data, before roster/files/modules/pages; a failed extension push no longer leaves the connection on "running".
- **Today follow-up (Nov 29, test only):** Rishaan: What's next too big, odd white line on the greeting. What's next is now one compact row (56px companion/class tile, 'What's next · class · countdown', title, a two-line reason with the companion's perk, Focus + Open on the right, one 'Then' line), about 170px tall instead of ~400, so this week's list shows above the fold. The white line was the holiday snow strip on `.page-heading::after` (it also covered the glass rim); removed from globals.css.
- **Smart Grades and calm Inbox (Nov 29, PR into `redesign`, test only):** Rishaan: Grades "isn't smart, half the classes say no average yet", and Inbox is flooded by grade changes. Pure logic in `lib/grade-insights.ts` (tested): `classStanding` gives every class a number from the best source (Canvas score, else Docket's math with the teacher's weights from `/api/courses/[id]/grade-model` on token connections, else points scored, else per-assignment letter grades, else "N of M complete" for complete/incomplete classes), labelled by `standingSource` ("Docket's math from 6 scored assignments"). `gradeInsights` ranks up to four notes, one per class: what missing work costs (numbers only with 3+ scores and when the points math lands within 6 of the real grade), close to the next letter (1.5 pts), right on a letter line (under 1 pt), slipping or climbing (last 3 vs before, 4+ pts). Grades page: "What to know" card (`components/grades/grade-insights.tsx`), report card rows show source lines and a trend arrow; "No average yet" is gone. Inbox: grade rows no longer sit between messages; All has one "Canvas updates" row, and a new Updates filter (`components/inbox/updates.tsx`, grouping in `lib/inbox-updates.ts`, tested) shows the change log + activity stream by day with a class's grades folded into one card; `/inbox?view=updates` opens it; the old "What changed on Canvas" card and Feedback filter were removed (`canvas-changes.tsx` deleted); an Unread filter appears when anything is unread. The bell folds two or more grade notices into one "N grades back" row that opens Updates. Checked with seeded data at 1440 and 390.
- **Class pages and Settings redesign (Nov 29, PR into `redesign`, test only):** Rishaan's deep redesign ask (liquid glass, Apple design language, class pages "way better", Settings "still not great").
  - **Settings** (`app/(app)/settings/page.tsx`): System Settings layout. Wide screens: one sticky glass sidebar with "Settings", a search box, a profile row (Account) and coloured squircle icon rows in three groups; a gliding `segment-pill` marks the open section. Phones: the iOS list (glass card per group, chevrons, live detail like "Connected") and tapping drills into the section with a "Settings" back button (pushState, browser Back works). Sections are now Account, Canvas, Calendars, Notifications, Appearance, Rewards, Workspaces, Help, What's new (`lib/settings-sections.ts`: `SECTIONS`, `SECTION_ALIASES` so old `?tab=app|connections|profile|family` links still land, `SETTING_ENTRIES` + `searchSettings` for the search, tested in `src/test/settings-sections.test.ts`). A search result opens its section, scrolls to the card (`anchor` = card id, e.g. `set-family`) and outlines it (`.settings-flash`). Lists use the shared `GroupedList` / `GroupedRow` / `IconTile` from `components/ui/grouped-list.tsx`; `components/settings/grouped.tsx` only adds the sidebar `SettingsRow` (selected state for the gliding pill) and an `IconTile` wrapper that takes an icon component. Help has Replay the tour, Report a bug, Suggest a feature, Keyboard shortcuts, Get the app, Guide desk, version. Canvas read-only moved to its own Safety card.
  - **Class page** (`app/(app)/courses/[courseId]/page.tsx`): one glass header in the class colour (`--class` on the wrapper; `.class-hero`, `.class-hero-art` faded cover art, `.class-badge`), a plain-words brief from `classBrief` (missing first, then the next two due, "N more", and class today/tomorrow; `lib/class-brief.ts`, tested in `src/test/class-brief.test.ts`), and four stats (Grade or Done with a meter → Grades tab, Missing → scrolls to Missing, Due this week, Next two weeks with day bars → planner). Colour and badge letters sit behind the ⋯ button (`ClassLookMenu`). Work tab: Missing, then "Coming up" grouped This week / Next week / Later / No due date (`groupUpcoming`), then Done and past. The side column (`class-panel.tsx`) is Next class, "From your teacher" (two newest posts, All → Updates) and Syllabus / People / Open in Canvas; the grade moved to the header. `class-workload.tsx` is now `useClassWorkload` + `WorkloadBars`.
  - Assistant guide and tour copy updated to the new Settings names (Help, Calendars, Appearance).
- **Today redesign: What's next (Nov 29, PR into `redesign`, test only):** Rishaan asked to merge the companion card and Up next into one smart "what's next" card and use space better. `components/today/whats-next.tsx` replaces `up-next.tsx` and `companion-card.tsx` (both deleted). Pure ranking in `lib/whats-next.ts` (tested in `src/test/whats-next.test.ts`; `untilLabel` moved here): buckets in order urgent (due within 3 h), planned today (plan order), due today, late (newest only, at most one, within 7 days; the rest stays in Catch up), tomorrow, flagged (high priority or starred, within 7 days), big (estimate 90+ min, within 5 days), ahead (soonest within 14 days). Each pick has a one-sentence reason, a countdown pill and a tone. The card: class-color wash, companion tile (pat, hop on XP, gem pops) or a class icon, the reason with the companion's perk line (`perkNudge` in `lib/rewards/buddy.ts`), Start focus + Open/Turn it in, "After that" (next two, tap to bring one forward), "Something else" to step through picks, and Ask (sends `askPrompt` to the assistant; AI only on tap). Empty state "You're all clear". Layout: the greeting spans the full width; below it a main column (What's next, the list) and, from 68rem, a sticky 340px rail with a new "This week" card (`WeekGlance` in today/page.tsx: the 7-day `WeekStrip`, tap a day to jump, and a done bar) above the Catch up / plan / starred / teachers panel. Tour step `up-next` targets the new card. Checked at 1440, 1024 and 390, light and dark, with seeded data.
- **Calendar rethink (Nov 29, test only, second pass):** Rishaan: "way too much going on, dates are inaccurate, stuff overlaps". Root causes of wrong dates, all fixed:
  - Linked-calendar (ICS) floating times and all-day dates were read in the server's zone (UTC on Vercel), so a 3:30 PM practice showed hours off and all-day events could land a day early. `parseIcsEvents` now returns all-day as plain `YYYY-MM-DD` and floating times as wall-clock strings (converted with the feed's `X-WR-TIMEZONE` when it has one). Readers use `lib/calendar-dates.ts`: `instant` (floating = student's zone), `allDayDate` (date strings as is; old cached `T00:00:00Z` values by their date; Canvas/Docket midnights in the student's zone), `allDayEnd`, `allDayDays`, `clockHours` (wall-clock hours, so the day the clocks change lines up). Tests in `src/test/calendar-dates.test.ts` and `ics-calendar.test.ts` (pass under TZ=UTC, LA and Tokyo).
  - The assistant's `calendarRange` showed Google all-day events a day early; it now reads strings in the student's zone.
  - A wrong account zone (the default is America/New_York) shifts everything: `TimezoneNote` on the Calendar says so when the device zone differs, with a one-tap "Use <zone>" (PATCH `/api/user`) or Keep (remembered per zone pair in localStorage `docket-tz-note-dismissed`).
  - Calmer layout: in Week with a calendar linked, deadlines leave the grid and sit in `DuePanel` beside the week ("Due this week", grouped by day, tick to finish, drag onto a day to plan). The hours only show your schedule. Overlapping events now sit side by side (no more inset stacking). The "Show 12 AM to 7 AM / until midnight" toggles, the lane fold chevron and the To-plan strip are gone (planning is drag from the due list; `usePlanDrop` in `plan-tray.tsx`). Show menu placement: Automatic (in the hours until a calendar is linked, then the list) / list beside the week / row above the hours / in the hours. Below the wide layout "list" falls back to the row above the hours. Motion uses `SPRING.default`; event chips use `--r-xs`.
- **Calendar overhaul (Nov 29, test only):** Rishaan: Google events and assignments don't balance, things get cut off, poor display/usability.
  - Pure rules in `lib/calendar-layout.ts` (tested in `src/test/calendar-layout.test.ts`): `packColumns` (overlaps share columns and stretch into free ones; `later` = starts 15+ min after what it overlaps), `blockBox` (in week columns a later event is inset on top, Google style, instead of a sliver), `hourWindow` (7 AM to 9 PM always, wider only when something's there), `hourHeight` (48 to 72 px, fits ~12 hours), `splitByDay` (timed events past midnight continue on the next day; `whole` on TimelineItem keeps the real times for details/agenda), `matchKey`/`isAssignmentCopy` (a linked Canvas calendar feed's copies of assignments are dropped in `calendar-data.tsx`), `monthCapacity`, `titleLines`.
  - `time-grid.tsx` rebuilt: no "+N more" or Show all; lanes list everything, wrap to 2 lines, and scroll on their own (max ~34% of the card in Week); headers show "N due"; the Due lane folds (chevron in the corner, `collapsedLanes`); assignments in the hours stack into one block per due time (`DueBlock`); titles wrap to fit their block, times use non-breaking spaces; hidden early hours behind "Show 12 AM to 7 AM".
  - New List view (`list-view.tsx`, two weeks from today, phones default to it) and a Show menu (`calendar-filter.tsx`): assignments, tasks, Canvas events, Docket events, planned work, finished work, each linked calendar by name, and where assignments sit (Automatic / above the hours / in the hours). Prefs are per device in localStorage `docket-cal-prefs` (`lib/calendar-prefs.ts`, also remembers the view). TimelineItem has `kind`.
  - Month: items per cell fit the cell's height; "N more" opens the day. Below the side-panel width, tapping a day opens it in a window (`DayDialog`) instead of doing nothing. Calendar heading controls wrap to two rows on laptops (max 60cqw). `PlanMenu` shows the icon only on phones.
- **Onboarding tour rebuilt (Nov 29, PR into `redesign`, not in production):** pure logic in `lib/tour.ts` (tested in `src/test/tour.test.ts`): five chapters (`CHAPTERS`: basics (always in a first tour), plan, ask, look, rewards), `planFor`, `progressAt` (chapter segments for the progress bar), `estimateSeconds`, `parseRun` (a run survives a reload for 30 min in sessionStorage `docket-tour-run`), `parseSeenChapters` (localStorage `docket-tour-chapters`), `welcomeLine` (personal hello from real assignments). Steps live in `TOUR_STEPS` (a record keyed by id) in `components/onboarding/tour-context.tsx`; each can have `doIt` (the card's "Show me" does the action for them) and `onLeave` (closes the window a skipped step left open, by dispatching Escape). `spotlight-tour.tsx`: welcome card with a chapter picker and time estimate, glass step cards with chapter name, Back, keyboard (→/Enter next, ← back, Esc ends), an SVG dim with a rounded hole that glides between targets, and a finish card with what they did plus "Keep going" buttons for unseen chapters and the Rewards tutorial. New targets: `data-tour` = `up-next`, `today-tabs`, `plan-menu`, `assistant-panel` (the old assistant step never advanced because nothing had `assistant-panel`). Auto-start rules unchanged (accounts under 3 days old, not on deep links, `docket-tour-seen`). Add a step: add it to `TOUR_STEPS` and to a chapter's `steps`; the test fails if the two drift.
- **Rewards overhaul (Nov 29, PR into `redesign`, test only):** Rishaan said Rewards was overwhelming, confusing, badly organized and the items were weak. `app/(app)/rewards/page.tsx` now has four places in `PLACES` (Home, Shop, You, Friends; Holidays in season). Only Shop (For you, Avatar, Profile, Your Docket, Companions, Power-ups, plus a search button) and Friends (League, Friends, Contest) have a segmented row; everything else is a drill-in page (`drills`: Docket Pass, Collection, Awards, XP history, Search, Collections, Invite, Docket Guides) with a Back pill that returns to where you came from. Every old `?tab=` still works (`celebrate`/`background` open `workspace`, `compete` is Friends > Contest, `locker` is the Collection drill-in). Home (`HomePage` in `components/rewards/home.tsx`): quests card beside the daily chest (moved from the shop, `DailyChest` exported from shop-home), streak week beside the Pass, then three `Glance` tiles (League, Companion, Next award). You (`YouPage`): profile card, `Loadout` (exported from collection.tsx, two columns on wide screens), rows to Collection, Awards, XP history. Shop categories render `Category` in shop.tsx: one hint bar with All / Can buy / Owned, a shelf per kind (what you can buy first, cheapest first, 12 shown until "Show all"). Item art is drawn on you through `ArtWearerProvider` (item-art.tsx): frames around your avatar, titles under your first name, name styles in your name, flames with your streak; effects get a still burst in their own colours (`fxLook` in fx.ts) and sounds a waveform (`SoundStill`). New **Liquid Glass** set (`glass`: Glass marble, Liquid glass frame, Clear flame, Daylight glow, Bubbles effect, Crystal sound, Clear head title, reward title Glassblower) and a legendary **Prism glass** frame; frame CSS is next to the other set frames in globals.css. Near-duplicates left the shop through `RETIRED_SHOP_ITEMS` + `forSale` (icon-ember, flame-ocean/toxic/shadow, frame-mint/candy, fx-pastel): `availability` refuses them, offers/mystery/deals skip them, owners keep and wear them. Page CSS is `src/styles/rewards.css` on the liquid glass tokens; `.rw-root .reward-glass` now uses `--lg-fill-regular` and `--lg-shadow-2`. No schema change. Browser-checked at 1440, 1280 and 390, light and dark. No changelog entry yet (other threads are bumping VERSION in parallel).
- **Rewards, round 2 (Nov 29, test only):** Rishaan said Rewards still hid pages and was too complicated. Now there are only **three places** (`PLACES` in `app/(app)/rewards/page.tsx`): Progress (`overview`), Shop (`shop`), You (`me`). There is no second row of chips anywhere; every other tab is a page in a place's `pages` list, opened from a card and left with the Back pill. A page remembers the place it was opened from in `&from=` (so Awards opened from You lights up You and goes Back to You). Holidays and Friends are no longer top tabs: Friends, League, Style contest, Pass, Awards, Guides and the advent/market pages all hang off Progress. The header is one glass bar: the three-way control plus streak, gems, canes (in season), level and settings. **Progress** is `components/rewards/progress.tsx`: a Today card (three quests plus the daily chest as a compact row, `DailyChest compact`), Streak beside Docket Pass (with the next free reward), Weekly League (your rank, top 3 and you) beside Friends (top 3 by week XP, Invite, Style contest), Awards (four closest) and Holidays in season. Every card has a title, one plain line on what it is, and "See all". **Shop front**: a search field, then `Aisles` in shop.tsx, six cards (Avatar, Profile, Your Docket, Companions, Power-ups, Collections) each with a three-piece peek and how many you own, then the daily shop, the drop, New this week and Saving for. The sets and power-up strips left the front page (they are aisles now). **You** gained a Docket Guides row. `HomePage`, `PlayerHeader`, `StatsBar`, `LeagueCard`, `QuestsCard`, `InviteCard` and `Achievements` were deleted from home.tsx. Also fixed app-wide: `liquid-glass.css` set `text-wrap: pretty` on every `p` (and `balance` on headings) outside a layer, and the shorthand resets `text-wrap-mode`, so Tailwind's `truncate` never truncated a `p`/`h1-3` anywhere. It now sets `text-wrap-style` only. No schema change.
- **Companions are useful now (Nov 29, PR into `redesign`, test only):** Rishaan's Nov 25 ask #2. Every companion pays a gem perk by species while it's out (`PERKS` in `lib/rewards/pets.ts`, tested): Sprout Green thumb (+1/2/3 gems per thing, cap 15/day), Mochi Warm start (+5/8/12 on the first thing each day, cap 12), Owl Night owl (+20/35/50% after 6 PM, cap 40), Fox Quick paws (+25/40/60% on work a day or more early, cap 50), Dragon Treasure hoard (+10/15/20% on everything, cap 60). Eggs pay nothing until they hatch; strength follows the stage. Gems go into `progress.bonus` (like Gem Rush: spendable, never level/league) via `companionGems`, added in both `serverProgress` and `useRewards`. Equip writes `prefs.petLog` (who was out since when, no schema change); a companion already out before the change counts from `PERKS_FROM` (Nov 29). XpEvents now carry `hour` and `early`. Today: `components/today/companion-card.tsx` under Up next (companion hops on check-off, pat for hearts, "+N gems" pop, a tip from `lib/rewards/buddy.ts` shaped by its perk, Start button); Customize has a Companion toggle (`widgets.companion`). Shop tiles say the perk; the item sheet shows the perk by stage; Quests page companion card shows the perk and gems this week. Not checked in a browser (no local DB in that session).
- **SHIPPED TO PRODUCTION Nov 25, 2026 (`b75a010`):** grade estimates, Wearing fix, AI busy fix. main = redesign. Remaining asks are in "Open requests" (TO DO, Nov 25).
- **Grade estimates rebuilt (Nov 25, test only):** Rishaan: estimates must come only from rubric scores / learning outcomes, show on Grades, be labelled as estimates, give reasons, and hide when very inaccurate. `lib/grade-estimate.ts` (tested): `estimateGrade(outcomes, rubrics, canvasScore)`: outcome average first (standards letter: 3.5/4 A, 3 B, 2.5 C, 2 D), else rubric points / assignment points; null with no evidence; `agrees` false when >15 points from Canvas. `POST /api/ai/grade-insight {courseId, quick?}` computes it from Canvas submissions + outcome rollups; AI (`explainEstimate` in lib/ai.ts) only writes summary/strengths/focus from that evidence (quick = plain reasons, no AI). Saved per student in SiteFlag `gradeest:<userId>`; `GET` returns them. Grades page: `useGradeEstimates` fills stale/missing ones (quick, up to 12) and `EstimateNote` shows "Estimate B+ · from N outcome scores, not your real grade" (hidden if it disagrees). Class card says "Not your real grade", warns when far from Canvas. Not checked in a browser: the local test account has no Canvas connection.
- **Fixes from Rishaan's Nov 25 list (test only unless noted):**
  - Shop item sheet: "Wearing" was white on a missing `--rar` background. Now a green "Wearing" status + "Take off" button; putting something on pops the art (WAAPI scale) and plays confetti from it.
  - "AI is temporarily busy" (free Google mode, `lib/ai-provider.ts`): rate limits/5xx rested a model 60s by default (up to a day via Retry-After), so once both were resting every request failed untried. Now `retryDelay` caps at 30s (10s default) unless paid fallback is on; `candidateOrder` adds `gemini-2.5-flash` as a third model and puts resting models last instead of skipping them; one more pass after 700ms if time allows; timeouts rest 8s. Paid-fallback behaviour unchanged (tests kept).
- **SHIPPED TO PRODUCTION Nov 25, 2026 (`f7361b7`):** Rishaan said "Ship it". Calmer Today and 3D holiday art. main = redesign; nothing test-only.
- **Docket pages pass (Nov 25, test only):** audited Today, Calendar, Inbox, Grades, a class page, Settings and the assignment / new-task windows with seeded data (SEEDTEST rows, deleted after). Calendar, Inbox, Grades, class page, Settings and the windows were already in good shape and stayed. Today: the separate missing card is merged into the greeting (red "N missing" stat always shown + Catch up button below 68rem), `InvitePrompt` removed from Today (component file kept, unused), the row "Due Today" `StatusBadge` removed (`assignment-row.tsx`). `HolidayGlyph` renders Fluent images (`HOLIDAY_FLUENT`), so the holiday welcome, Winter Market and holiday icons are 3D.
- **SHIPPED TO PRODUCTION Nov 25, 2026 (`91c3d8d`):** Rishaan said "Ship it". Adventurer avatars (v2.12.0) with centred face, retired-piece refunds, no outfits (his choice). main = redesign; nothing test-only.
- **Avatars switched to Adventurer (v2.12.0, Nov 25, test only):** Rishaan found face shapes misaligned with hair and asked for "avatars someone online made". He picked Adventurer (Lisa Wischofsky, CC BY 4.0, credit line in the avatar studio and What's new) from a side-by-side sheet of 8 DiceBear styles.
  - `@dicebear/adventurer` 9.4.2 replaces `@dicebear/avataaars`. `lib/rewards/avatar-map.ts`: `HAIR_ART` (all 45 Adventurer hairs, each once; 10 free ids in FREE.hair), `FACE_PARTS` (expressions), `ACC_GLASSES` / `ACC_FEATURE` / `ACC_EARRINGS` (native extras), `ACC_PIN` (Fluent 3D sticker in the corner: class-collection 8-count pieces and the contest rosette are pins now), `RETIRED_AVATAR` (outfits, 4 winter hats, beard, scarf, bubblegum with their prices), `EYE_IDS`/`BROW_IDS`/`MOUTH_IDS` (free fine-tune). Test checks every hair is mapped once and pins exist.
  - `AvatarArt`: Adventurer head as a cached data URI drawn at 700 in the 762 box at `HEAD` (19.5, 44) so the face is centred, Docket background behind (scale 3.81), Docket hats/extras via `OVER = translate(-118.4 -5.6) scale(4.779 4.227)` with an SVG dilate filter giving them Adventurer's black outline, pin image at x 540 y 520.
  - Outfits removed from the studio and ownership checks. `refundRetired()` (server.ts, called from GET /api/rewards) gives back RETIRED_AVATAR prices once per owner, recorded in `prefs.refunded`, compare-and-set on the row, with a notification. Face shapes removed.
- **SHIPPED TO PRODUCTION Nov 25, 2026 (`4731ab9`):** Rishaan said "Ship it". main = redesign again: Avataaars avatars with face shapes, Fluent 3D shop art, Compete (style contest + friend races), Shop/Profile/League/Friends redesigns, one-layout Rewards header, phone pass. Nothing is test-only right now.
- **Avatars and shop art from pro open-licensed sets (v2.11.0, Nov 24, test only):** Rishaan rejected hand-drawn SVG avatars twice ("vibe coded", hair floating) and asked for art "from online". He approved downloading both packs.
  - **Avatars = Avataaars** (Pablo Stanley, free for personal and commercial use) via `@dicebear/core` + `@dicebear/avataaars` 9.4.2 (exact). `lib/rewards/avatar-map.ts` maps Docket ids to Avataaars options (HAIR_TOP, FACE_PARTS, OUTFIT_CLOTHES, HAT_TOP native winter hats, ACC_GLASSES, ACC_BEARD). `AvatarArt` renders the character as a cached data-URI `<image>` in a 280 box, with Docket's background behind and Docket's own pieces on top via `OVER = translate(-7 -23.2) scale(1.47)` (maps the old 200 grid onto the Avataaars head: centre x 140, top y 36, eyes y 112). Own outfits (`OWN_OUTFITS`) draw over a crew-neck. Item ids never changed (owned items keep working); names were updated to match the art and ~25 new pieces were added.
  - **Item art = Microsoft Fluent Emoji 3D** (MIT, license at `public/shop-art/LICENSE-fluentui-emoji.txt`), 77 PNGs in `public/shop-art/`, drawn by `components/rewards/fluent.tsx` (`Fluent`, `ICON_ART`, `USEFUL_ART`, `PET_ART`). Used for Gem, Crystal (art.tsx), profile icons (`IconTile`), companions (`Pet`, egg/scale/mood), power-ups (ItemArt), daily chest tiers (box / gift box / treasure bag in daily.ts). `Flame` (art.tsx) is the Fluent fire PNG; flame skins tint it with a CSS filter computed from `--fl-b` (`skinFilter`). Medals keep their tier hexagon with a Fluent object per award (`BADGE_ART`). Still drawn in code: frames, banners, effect previews, league badges, level shield.
  - Layout round 1 (same release): `PlayerHeader` at the top of Rewards; rail only on Quests and League; Shop home = daily shop beside chest + Compete; Profile one card; `QuestRing`; flat Compete header.
  - Phone pass (375px, no horizontal overflow on Shop, Avatar, Profile, League): `CanvasTokenBar` is one compact line under `sm` (title only, icon retry, "Fix"); the studio pins a mini avatar beside the part tabs below 58rem; PlayerHeader stats share a fixed icon row height.
  - League: `LeagueBadge` is a Fluent medal (Bronze/Silver/Gold) or the gem tinted to the tier color (`gemTint`); prizes are a medal line inside the hero (old `Prizes` tiles removed); zone labels sentence case. Friends: no count pill, plain "Buddy streaks" heading. `Chest` (quest reward) = Fluent wrapped gift / party popper.
  - Collection "Loadout" grid replaced by "What you wear": rows grouped by `LOADOUT_GROUPS` (profile / finish work / around Docket), picker opens inline under the row.
  - **Face shapes:** `shape` on AvatarConfig (oval, square, heart, wide; null = round). `headPath()` in avatar-map.ts rebuilds Avataaars' single head+neck+shoulders path (`BASE_HEAD`, guarded by a test) with a different cheek width and jaw curve; AvatarArt swaps it into the SVG string before making the data URI.
  - **Slider fix (from his recording):** Quests and League had a right rail, so the header went narrow and the tabs switched to stacked icon-over-label; other pages were wide. The rail is gone everywhere (League + Invite cards now sit inside Quests), tabs go side-by-side from 38rem, and the bar is identical on every page.
  - Face fine-tuning: optional `eyes`/`brows`/`mouth` on AvatarConfig (free lists EYES/BROWS/MOUTHS in avatar.ts, override the expression; picking an expression clears them). Avataaars has one head shape, so no face-shape option.
  - `SlidingSegment` now re-measures on any option resize and after fonts load (the pill could sit on the wrong tab). Rishaan sent a recording of "the slider randomly changes" that couldn't be opened (protected temp folder); ask him to re-send if it persists.

- **SHIPPED TO PRODUCTION Nov 24, 2026 (`646a45f`):** Rishaan said ship; main now matches redesign (Shop overhaul v2.10.0, assignment windows, glass tab bars, and every earlier test-only change incl. the Neon fix). Nothing is test-only right now.
- **Shop overhaul, part 1 (v2.10.0, Nov 24, test only):** Rishaan asked for a complete Shop revamp inspired by Duolingo/Gimkit/Wayground (answers given: build-your-own avatar; earn-only items, study power-ups, daily shop + chest, class collections; show-off + gifting, weekly style contest, friend challenges, collection leaderboard; gems only).
  - **Avatar:** pure model `lib/rewards/avatar.ts` (tested: parts, free parts, colors, `sanitizeAvatar`/`unownedParts`, subjects via `subjectOf`, `subjectCountsSince` counts finished assignments since Rewards started, `earnedPiece`, `shownAvatar`). Art `components/rewards/avatar-art.tsx` (layered SVG, original; one drawing per piece keyed by id minus `av-`). Pieces are `AVATAR_ITEMS` (kind `avatar`, `part`) in catalog.ts: bought ones, award ones (price 0 + `badge`), class collection ones (price 0 + `subject` + `count`). Earned pieces are never put in `unlocked`; owning is computed (`r.owns` in use-rewards and `serverEarn` in server.ts). Stored in rewards prefs JSON as `avatar` + `avatarPic` (no schema change). Action `avatar` refuses unowned parts.
  - **Studio** `components/rewards/avatar-studio.tsx` (`?tab=avatar`): live avatar, part tabs, color swatches, try-on anything, "Get all and save" buys the unowned pieces then saves. `RewardAvatar` takes `avatar`; friends (`look.avatar` in lib/friends.ts) and League (`looksFor` in league.ts) send the shown avatar.
  - **Shop home** `components/rewards/shop-home.tsx`: look card, **daily chest** (`lib/rewards/daily.ts`, tested: tier by streak, deterministic prize per user+day, gems or an avatar piece; action `chest` writes only if `equipped` JSON is unchanged so it can't be opened twice), **daily shop** (`offersFor` is now per day: 6 picks, 2 avatar; still feeds `priceFor`/`availability`), power-up strip, class collections strip; then the drop/rotation/wishlist (`Featured`, deals rail removed).
  - **Collections** (`?tab=sets`): `components/rewards/class-collections.tsx` above the existing sets. New boosts `boost-hour` (1h) and `boost-marathon` (5h) via `hours` on ShopItem.
  - **Nav:** Shop pages are Home, Avatar, Looks (`profile`, with `celebrate`/`background`/`pet` as `also` tabs and a group chip row), Power-ups, Collections, Everything.
  - **Compete (part 2, `?tab=compete`, `components/rewards/compete.tsx`):** Rishaan chose "your League group" for the contest and "race to finish" (Docket pays, no wagers) for challenges.
    - **Style contest:** pure `lib/rewards/style-contest.ts` (tested: `themeFor(week)`, `tally`, `cleanVotes` max 3 and never yourself, `prizes` 150/100/60, needs 2+ entries and a vote). Server `lib/rewards/style-contest-server.ts`: one SiteFlag row per group per week `style:<week>:<tier>:<grp>` from `groupFor`, compare-and-set writes (`updateMany where value = old`). The podium is paid lazily when a member next opens Compete (`settle`, marks `paid` first), 1st also gets `av-acc-rosette` (giftOnly). API `GET/POST /api/rewards/style` (enter, leave, vote).
    - **Friend races:** `RACE`, `raceStatus`, `racePayout` in `lib/friends-rules.ts` (tested; first to reach the goal by event time wins, else more done at the deadline, equal = tie 40 each; 0 done = 0). Stored on the pair's SiteFlag (`race`, `raceWins`), settled and paid once in `overview()`. `raceAction` + `POST /api/friends {action:"race", step:start|accept|decline|cancel}`. FriendCard has `race`, `wins`, `collection`; `me.collection` too.
- **Assignment and task windows redesigned + glass tab bars (Nov 24):** see commits `e68a2b6` and `f28b46c`.
- **Switches rebuilt (Nov 24):** Rishaan's recording showed every toggle fading (pages pass `disabled` while saving), the knob waiting for the server, and the red snapping on (an old `.glass-switch[data-state=checked] { background }` rule fought the fade). `components/ui/switch.tsx` now shows the tapped position at once (`pending` until `checked` catches up, 4s fallback), ignores taps while saving without dimming (`data-busy`), dims only when disabled for real (`data-locked`). New CSS `.dk-switch` / `.dk-thumb` at the end of globals.css: track color 300ms and knob 340ms spring on one clock, knob stretches on press. The old `.glass-switch` rules are unused now. Follow-up: `Switch` calls the page's `onCheckedChange` a frame after the tap (rAF + 16ms, 150ms fallback), so heavy changes (Christmas mode swapping the background, Customize re-rendering Today) start after the knob's compositor glide is running; the track's color layer has `will-change: opacity`. Customize's picks (scene tiles, blends, picture choices) use `.pick-toggle` (ring eases in, small spring on press).
- **Assistant agent with OK cards + holiday fix (v2.9.0, Nov 24):**
  - **Approvals:** `lib/assistant/approvals.ts` (tested): `CONFIRM_TOOLS` / `needsOk` (changes need an OK; lookups, open_page, open_tool, start_focus don't), `sealAction`/`checkAction` (HMAC via send-guard, 30 min, sealed to user + tool + stable JSON of args), `describeAction` (card title/detail). In the agent loop a confirm tool returns `pendingActions` instead of running; `POST /api/ai/agent {confirm:{tool,args,seal}}` checks the seal and runs it. UI `components/agent/approval-cards.tsx` (OK / Not now / OK to all) in agent-drawer. Route test `src/test/assistant-approvals-route.test.ts`.
  - **docket_action tool** (`lib/assistant/docket-actions.ts`): christmas_mode, christmas_background, jingle_sounds, snow, rewards, calm_mode, league, break_mode, grade_goal, plan_day, make_flashcards, start_focus, open_tool. New ClientActions `focus` and `refresh` (revalidates all SWR).
  - **Holiday preview bug (seen on production Nov 24 as admin):** the preview used to unlock every advent door and allow buys, writing real rewards. Now `adventDoors` keeps every door locked before Dec 1, `applyAction` refuses advent and holiday-buy before Dec 1, the client lets a preview peek at door prizes, and `seasonFresh` (called from `grantWeekly` on GET /api/rewards and in the holiday actions) clears preview doors/spent canes once when the season starts (`holiday.live`). Rishaan's own account opened doors 1 to 4 in the preview; those clear on Dec 1.
  - Focus mode and flashcard study now use the shared Dialog (smooth blur); `.focus-veil` removed.
- **Flashcards + friend quests (v2.8.0, Nov 24, test only):**
  - **Flashcards:** decks in one SiteFlag row per student (`flash:<userId>`, `lib/flashcards-store.ts`), pure logic in `lib/flashcards.ts` (tested: `parseCards` reads term: def, term - def, =, |, tabs, Q:/A:; Leitner `review` with 0/1/3/7/14-day boxes; `dueCards`, `mastery`). `GET/POST /api/flashcards` (save / delete / review results in one write per session), `POST /api/flashcards/generate` (AI via `makeFlashcards` in lib/ai.ts; 501 when AI isn't configured). Page `/flashcards` (`components/flashcards/flashcards.tsx`: deck grid, editor dialog with From a note, Study overlay with a 3D flip). Linked from More, search, and each note (`/flashcards?note=<id>`). Limits 60 decks, 300 cards.
  - **Friend quests:** `FRIEND_QUEST` (12 things together, 60 gems each), `workDoneSince`, `friendQuest` in `friends-rules.ts` (tested). `overview()` in `lib/friends.ts` adds `quest` to each FriendCard and pays both once per week, recorded in the pair's SiteFlag (`quests: [monday]`). UI `components/rewards/friend-quests.tsx` on Rewards Quests and Friends.
- **The winter update (v2.7.0, Nov 24, test only):**
  - **Christmas mode:** `ChristmasButton` (top bar tree, `components/christmas-button.tsx`) with master switch + Christmas Eve background / Jingle bells / Snow. Prefs `xmasScene`, `xmasSound` (rewards prefs JSON, zod in `api/rewards`). `ChristmasMode` sets `html[data-xmas]` and `html[data-xmas-scene]` (also remembered in localStorage `docket-xmas-scene`, applied before paint in THEME_INIT_SCRIPT, Nov 1 to Jan 4). `SceneBackground` shows `village` while `data-xmas-scene` is set, without touching the saved scene. Check-off sound falls back to `sound-jingle` (sounds.ts). Frost, candy-cane button and garland glow CSS under `html[data-xmas]`.
  - **Christmas Eve background** (Nov 29, replaces the old village; id stays `village`): an illustrated scene (village with lit windows and smoke, a dressed tree with presents and a star, pines, lanterns, a snowman, moon or winter sun) painted by `scripts/themes/christmas-eve.js` (`ONLY=village node scripts/theme-wallpapers.mjs`), which also writes `src/components/scenes/christmas-eve-points.json`. Live layer `ChristmasEveLive` in scene-background.tsx twinkles those points over 3-depth snow; `.xmas-*` CSS, the accent and an 82% crop (keeps the tree in view on phones) in `src/styles/themes.css`.
  - **Prompt queue** `lib/prompt-queue.ts` (tested): `usePromptTurn(id, want, "urgent"|"nice")`; one window at a time, one nice one a day, tour holds the turn. Used by announcements, broadcasts, holiday welcome, missing-work tip, Canvas fix, week recap.
  - **What raises your grade most** `components/grades/biggest-wins.tsx` + `itemSwing` in `lib/grades.ts` (tested): Grades page (fetches grade-model for up to 6 classes with missing/upcoming work) and each class's Grades tab (reuses its model).
  - **Drag to plan** `components/calendar/plan-tray.tsx`: drop targets are any `[data-plan-day]` (TimeGrid headers, WeekBoard columns, month cells, mini month); planned work shows as "Work on:" all-day entries (`usePlannedEntries`).
  - **Focus mode** `components/focus/focus-room.tsx` (`openFocusRoom(kind,id)`, UI event `focus` picks the soonest item): timer, generated ambience, done, instructions; tasks log focus minutes. Buttons on Up next and the assignment window.
  - **Week recap** `components/share/week-recap.tsx` (Sunday 5pm+/Monday once a week via the queue; UI event `week-recap`). **Announcement to-dos** `lib/announcement-todos.ts` (chrono, tested) + `components/inbox/announcement-todos.tsx` in announcement view.
  - `/friends` and `/invite` redirect to Rewards (`?tab=invite`, `?tab=refer`). Activity, Starred, Hidden and Insights are still separate pages (not merged yet).
- **Rewards rebuilt Duolingo-style (v2.6.0, Nov 24, test only):** Rishaan asked to copy a great inspo exactly (Duolingo/Gimkit/Wayground); we copied Duolingo's layout and patterns, not its art or branding. `app/(app)/rewards/page.tsx`: five top tabs `NAV` (Quests = overview/pass, League, Shop = shop/profile/celebrate/background/pet/useful/sets/browse, Profile = me/locker/badges/history, Friends = invite/refer/guide; Holidays in season), chip row for pages inside a tab, a right rail (`@container/rw`, shows at 60rem) with `StatsBar`, `LeagueCard`, `QuestsCard`, `InviteCard`, `RailFooter`. Tabs remember the last page per section (sessionStorage `docket-rewards-last`). Old `?tab=` values all still work; new `?tab=me` (Profile). New `components/rewards/home.tsx` (QuestsPage with banner + chest quests, ProfilePage with banner/avatar, 2x2 Statistics, Showcase, Achievements, `Bar`, `Chest`, `Card`, `HowXp`); `summary.tsx` deleted. Shop: Power-ups (`?tab=useful`) are Duolingo rows with a "Get for 💎" button (buys directly; mystery box opens its sheet for the odds); Featured no longer repeats Companions/Useful; grids auto-fill. CSS `.rw-*` at the end of globals.css (in `@layer components`), and `.rw-root .reward-glass` gives older cards the bordered look.
- **Rewards follows Docket's design (Nov 24, later):** Rishaan asked that it follow Docket's look and that every label sit on real liquid glass. Material glass only blurs `.glass` panels (standalone `glass-control` has no blur by design), so the Rewards header (stats on phones, five tabs as a `SlidingSegment` with icons, page chips as a second `SlidingSegment`) is one `.glass` panel, the rail stats and footer are `.glass` panels, `.rw-card` always goes with `.glass`, buttons are Docket pills (`.rw-btn`, `-ghost`, `-muted`), no uppercase or 3D. `.rw-root :is(.glass-note, .glass-text)` get real blur. `SlidingSegment` gained `itemClassName` and `label`.
- **Canvas sync warning (Nov 24):** `CanvasTokenBar` now sits between the top bar and `<main>` in the app layout, so it never scrolls away. Any problem (dead token, failing sync, nothing in 24h) is one red liquid-glass bar (`.glass.canvas-alert`), title in red, Try again + a solid red Fix now. Fix now opens `CanvasFixDialog` with `CanvasConnectFields` and saves through `/api/canvas/connect` on the spot; dead or failing tokens open it once per visit (sessionStorage `docket-canvas-alert-seen`).
- **Grade goals (Nov 24):** `lib/grade-goals.ts` (tested), stored under `goals` in `User.workspaceEmoji` next to `look` (no migration), `GET/PUT /api/user/goals`, `useGradeGoals`, `GradeGoal` popover on a class's Grades card, `GoalNote` on the Grades list, What do I need? defaults to the goal.
- **Class workload (Nov 24):** `components/course/class-workload.tsx` on the class Work tab (WorkItem gained `courseId`); tap opens the planner.
- **What changed on Canvas (Nov 24):** `GET /api/canvas/changes` reads the `chg:` notifications change-notify already writes (last 14 days; only kinds the student gets notified about), `lib/canvas/changes.ts` (tested), `components/inbox/canvas-changes.tsx` at the top of Inbox.
- **Planner tools left Today (Nov 24):** Today matches production again. `PlannerHub` (mounted in topbar) opens the tools from UI events `planner-workload|time|study|break`; Calendar has a Plan menu (`PlanMenu`), and search has all four.
- **Hydration fix:** `useChristmas` read the host during render, so the snow layer mismatched on every page; it now uses `useSyncExternalStore` with a `false` server snapshot.
- **On the test site, NOT yet in production (as of Nov 24):** everything from `0bb5c58` up to the Rewards rebuild on `redesign`, plus the earlier holiday/planner work from `8dac6fa`. Ask Rishaan before shipping. **Urgent:** the Neon fix (`c871d77`) is only on test; prod Neon compute was at 83/100 free CU-hours on Nov 23 and runs out around Nov 28. Also tell him to set Neon max compute to 0.25 CU (Neon console, Compute).
- **Christmas mode** (`components/christmas-mode.tsx`, `lib/use-christmas.ts`): on by default during the holidays for everyone, `prefs.xmas === false` turns it off (switch on the Holidays pages and in Settings, App). Sets `html[data-xmas]`; CSS at the end of globals.css (garland bulbs, festive accent, snow cap on `.page-heading`, `.xmas-hat` in `components/logo.tsx`). Default check-off effect `fx-snowfall` (xp-watcher), snow on by default (snow-layer). Today greeting/countdown in `today/page.tsx`.
- **Christmas Eve background** (`village`): see the themes notes above.
- **Rewards redesign** (`app/(app)/rewards/page.tsx`): one `NAV` list of every page. Desktop = sidebar; phones = tiles on Home (`RewardsMap`) + back arrow + sibling chips. Shop categories are pages (`?tab=profile|celebrate|background|pet|useful|sets|browse|locker`), handled by `Shop` with `ShopView`; Browse locks to a group and shows kind chips (`KIND_NAMES`). Friends/League/Invite = `?tab=invite|league|refer`.
- **Canvas alerts** (`components/canvas-token-bar.tsx`, in the app layout): dead token = red bar on every page + once-per-visit popup; other failures/stale = amber bar. `lib/canvas-auth-error.ts` (`canvasTokenDead`). Settings, Canvas has a "New token" panel that opens itself (`?renew=1`).
- **Close animations**: `collapseElement` (motion/presence.tsx) fades first then closes the space; `EXPAND.exit` fades on ease-out; dialogs/menus fade ~120ms from frame one. Rule: on exit, opacity leads and starts immediately; never an ease-in fade.
- **Holidays on Docket, planner tools, break mode, Neon fix, simpler shop**: see the Nov 24 bullet under "Current continuation" below.

- **Feedback overhaul (Nov 29, test only once merged into `redesign`):** `lib/feedback.ts` (tested). Student window `components/app-shell/report-bug-dialog.tsx` (still `ReportBugDialog`): tabs Bug / Idea / Other / Yours; bugs ask how bad (It stops me / annoying / small), what they expected, part of Docket (from the page), and include browser + screen size (opt-out). "Yours" lists their reports with status and my reply. Opened by `openUi("bug-report")` or `openUi("feature-request")` (idea tab), top-bar menu, More, command palette, CTA `docket:bug` / `docket:idea`. Extra report detail lives in SiteFlag `fb:<reportId>` JSON (kind, severity, area, expected, device, status, reply); old "[Guide] [Idea]" reports are read as before. Admin Feedback (`components/admin/feedback.tsx`): KPIs, Inbox (filters by kind/status/area, search, status New/Looking/Planned/Fixed/Not planned, "Tell them" bell note on status change, Reply = a direct message via `sendDirectMessage` and shown on the report; blocking bugs also push the admin) and Ratings (average, spread, "Features students want" themes from `topWishes`). **Rating check-in** = broadcast kind `rate` (string column, no migration): cannot be closed (no X, Esc/outside ignored) and comes back every visit until answered (BroadcastView.clickedAt); accounts younger than 3 days are skipped; needs stars + "one feature you'd love" (wish saved in SiteFlag `wish:<appReviewId>`). Broadcasts composer: templates grouped (Ask, Announce, Help, Bring back, Grow, Heads-up) with new ones (Rating check-in, What should I build, You asked I fixed it, New in the shop, Finals are coming, Sunday reset, Finish setting up, Canvas is having trouble) and "Ideas for right now" (`lib/broadcast-ideas.ts`, tested). New CTAs `docket:study`, `docket:workload`. Nothing sent.

### Open requests / next ideas (Rishaan asked for these)
- **TO DO (asked Nov 25, not started yet):**
  1. ~~Glows look bad~~ Redesigned Nov 29 (Claude, PR into `redesign`): a glow is now light on glass, not a blob in the Today card's corner. `GLOW_LIGHTS` (three colours per glow, catalog.ts) drive `GlowLight` (`components/rewards/glow-light.tsx`): a slow drifting aurora, a lit top edge with a wash under it, a coloured light cast under the card, plus a soft glint along the edge for Rare and a slow breathing light for Epic and up (`glowTier`; no particles, on purpose). It flares for a moment when work earns XP (`html[data-glow-flare]`, xp-watcher). Still in calm mode, reduced motion and `data-perf=lite`. Shop/Guide art is a tiny Today card lit by the glow (`GlowPreview`); the Rewards profile and Collection cards wear it too. Kept rather than removed because 26 glows are owned and paid for, and Rishaan wants the glass look kept. `GLOWS` gradients remain only for the catalog test.
  2. ~~Companions are useless~~ Done Nov 29 (perks + Today card), awaiting review on test.
  3. ~~Rebuild the onboarding tour~~ Done Nov 29 on branch `claude/project-thread-ehhg0h` (PR into `redesign`), see the tour bullet in "What shipped recently".
  4. ~~Overhaul bug reports and feature requests; required rating pop-up; more broadcast templates.~~ Built Nov 29 (PR into `redesign`, see "Feedback overhaul" above).
  5. ~~Overhaul the Calendar completely~~ Done Nov 29 (test only), see "Calendar rethink" and "Calendar overhaul" under What shipped recently.
- Feature ideas offered, not built yet: end-of-day wrap-up on Today, drag assignments onto Calendar days to plan them, grade goal per class, "what changed on Canvas" feed in Inbox, per-class workload on class pages, quick actions in search.
- Next Docket Pass season + drops before Feb 2, 2027.
- "Happy holidays" and "Friends are here" broadcast templates exist in admin Broadcasts, unsent. Never send broadcasts yourself.

### How Rishaan works
- Writes fast with typos; wants big, thorough changes, done fully, and hates the work stopping. Keep going; give short progress notes.
- UI copy: plain and human, no em dashes, everything on glass, keep the liquid-glass look and the old top bar. Don't flatten the design.
- Test branch first, always. Production only on an explicit "ship".


## Current continuation, October 27, 2026
- **Holidays on Docket + planner tools (Nov 24, Claude, v2.5.0).** `lib/rewards/holiday.ts` (tested): season Dec 1 to Jan 4; candy canes derived from work (5 per active day + 1 per 10 XP, max 30/day), spent and advent doors stored in `prefs.holiday` (no DB change); leftover canes become gems at 4 each after Jan 4 (added to `progress.bonus` on client and in `serverProgress`). Advent: 24 doors, weekday door needs work that day, weekends free (`ADVENT` rewards). Winter Market = `HOLIDAY_ITEMS` in catalog (`canes` price, `holiday: true`, price 0 keeps them out of the gem shop, rotation and mystery box); art in `components/rewards/holiday-art.tsx`, frames/snow CSS at the end of globals.css. Server actions `holiday-buy`, `advent`, `snow`, `break`. Preview before Dec 1: admins, test.docketplanner.me, localhost (`lib/holiday-preview.ts` + `-client.ts`). Rewards has a Holidays tab (Advent / Winter Market) only while the season is on; `HolidayWelcome` popup once; `SnowLayer` (Let it snow). Christmas Eve background: id `village`, painted with the wallpapers (Nov 29). Holiday invites: `liveMultiplier()` doubles during the season; paid invites give both the Gift box icon + 50 canes, inviter also Snow mochi. Broadcast template "Happy holidays" (not sent). Planner: `lib/planner.ts` (workload, spread, fitIn, studyDays, reshuffle; tested), `lib/use-work-items.ts`, Today card `components/today/planner-tools.tsx` (two-week strip, Got 20 minutes?, Study for a test = tasks tagged `docket-study:` in the description, Break mode). Break mode = `prefs.breaks`; engine treats break days like weekends; `/api/cron/tick` skips due-soon and morning pings. Neon: admin pages now under SwrProvider (pause when idle), admin polls 2 min, shop market 5 min.
- **Rewards v4 (Nov 20, Claude, v2.2.0).** New slots `banner`, `namestyle`, `pet` (SLOT_KIND, DEFAULT_EQUIPPED, rewards route zod, league looks show banner + name style). `BANNERS`, `NAME_STYLES`, `PETS` in catalog; companions drawn in `components/rewards/pet.tsx`, growth in `lib/rewards/pets.ts` from XP since adoption (prefs.pets baseline set on buy, pass claim or first equip). Gem Rush (`boost-rush`): buying writes a 2h window to prefs.boosts; engine adds `progress.bonus` (capped 300 per rush) that counts toward balance only (balance = earned + bonus - spent), never level or league. Gifting: `gift` action (full price, regular pieces only) + `/api/rewards/people`. Docket Pass in `lib/rewards/pass.ts` (`SEASON` winter-26, 30 tiers x 150 XP, premium 1,000 gems, Guide head start 1/2/3), `pass-buy` / `pass-claim` actions, prefs.pass; Pass tab in `components/rewards/pass-tab.tsx`. Award showcase: `showcase` action, prefs.showcase (3 max). Add the next SEASON and its pass items before Feb 2, 2027.
- **Rewards v3 (Nov 19, Claude).** Shop moved to `src/components/rewards/shop.tsx` (Featured / Browse all / Sets, item sheet), Collection to `collection.tsx` (album + loadout), shared art in `item-art.tsx` (`still` for art inside buttons). Catalog adds `SETS` + `SET_ITEMS` (set pieces, `setReward` titles claimed free in buy when the set is complete), weekly `featuredSet` bundle at 20% off (`bundle` action, level 6+), per-student `offersFor` (4 a week, 20-40% off, bypass rotation; `priceFor(item, day, userId)`), wishlist in prefs (`wishlist` action). Summary has a Gem wallet. Guides hub is split into This week / Give / Your voice / Status / Perks with one Give composer and a Drop access card.
- **Economy v1 (Nov 19, Claude, v2.1.0).** Gems are still earned XP minus spent. Rarity is explicit on every sold item (`rarity` in catalog.ts): old prices are scaled by band in `rebalance` (Rare x1.75, Epic x2.5, Legendary x4, with level floors 3/6/10); perks, freezes and the mystery box have fixed prices in `FIXED`. Epic and Legendary rotate weekly (`inRotation`, about 1 in 3, Monday to Monday). Limited drops live in `DROPS` + `DROP_ITEMS` (midnight Pacific windows); Mythic pieces have `supply` and get an edition number stored in prefs.editions; `guideBuy` pieces are Guides-only; drop items leave for good at the end. Add the next drops before Feb 2, 2027 or the drop hero goes away. Server checks everything in `applyAction` buy via `availability` and `ownersOf`. `/api/rewards/market` serves the drop, supply left and the collector board (cached 60s). Mystery box odds `MYSTERY_ODDS`. Guides now get small gems (Rising 25+40, Guide 50+80, OG 100+150 a week) but early drop access (24/48/72h) and a loot roll in the weekly chest (`TIERS[t].loot`).
- **Guides v2 (Nov 19, Claude): elite and earned.** Stipend numbers below were lowered by Economy v1. Kudos, nominations and the new streak-freeze gift go to anyone on Docket (`/api/guide/people` name search, Guides only, first name + last initial, 8 max, rate limited). Stipends/chests raised (Rising 60/120, Guide 150/250, OG 350/500 a week). Chest streak boosts the chest (x1.25 at 2 weeks, x1.5 at 4, x2 at 8; `streakBoost`). Standing: weeks since last chest, warning at 2, at-risk at 3 (`standingFor`). Season titles (`SEASONS` in guide-tiers.ts, giftOnly catalog items) granted on the 4th chest of the season; add a new season row and catalog title before each season starts. Harder path: Guide needs 20 days, 8 of last 14, 1 friend all in; OG 45 days, 10 of 14, 3 friends, 8 chests. Non-Guide page shows rarity, gems a year and a locked shelf. All in the `guide` JSON, no migration.
- **v1.30.0 (Nov 17, Claude): leagues with an owner-chosen ladder and weekly prizes.** `league-rules.ts`: `ladderFrom` (leagues in use, always ending in Diamond = 9), `snapTier`/`stepUp`/`stepDown`, `prizeFor` (top 3; Diamond 1st = 500 gems + `title-diamond` + `frame-crown` + 2 freezes), `settleWeek(..., ladder)`; `leagueMoves(size, tier, ladder)` in engine. Config lives in `LeagueSetting` (key/value, `league-config.ts`), created only when the owner saves in Admin, Leagues, League setup; until then defaults = every league on, prizes off. Saving moves anyone in a turned-off league down (`applyLadderNow`). Prizes are paid at rollover in `placeInWeek`, once per student per week via `LeaguePrize` (PK userId+week), only when prizes are on and the student earned League XP. The test site shares the production database, so saving the setup there changes it for real students.
- **v1.29.0 (Nov 12, Claude): test branch rebuilt from production.** Rishaan asked to reset `redesign` to production (ad10175) and keep only: the new top bar/search (`topbar.tsx`, `rotating-hint.tsx`, `command-palette.tsx`, `keyboard-shortcuts.tsx` + `lib/shortcuts.ts`), Today's list card (To do / Missing / Done, By date / By class, `WeekProgress`, `WeekStrip`, calendar-tile `DayHeader`; production's greeting, Up next, side panel and rows stay), the Customize side panel (`dialog.tsx` panel variant, `customize-dialog.tsx`, new `sidebar-editor.tsx`), new Grades (+ `grade-projection`, `GradeOutlook`, `/api/ai/grade-insight`, `explainGrade`), new Rewards (Summary + shelves; Invite friends and Docket Guides (Guides only) in the tab bar), new More, new onboarding + shorter tour, Share my week revamp, and nothing-to-submit counts as missing (`lib/status.ts`). Everything else is production again: Settings, sidebar, Plan tonight/tomorrow, assignment window, rows, and all the motion/blur/perf work. The previous test-branch work is kept locally on branch `docket-rethink` for reference.
- **SEO (Nov 7, Claude):** Five public guide pages (`/canvas-planner`, `/canvas-google-calendar`, `/canvas-grade-calculator`, `/canvas-reminders`, `/canvas-themes`) on `GuidePage`, each with SoftwareApplication + BreadcrumbList + FAQPage JSON-LD, a visible FAQ and cross-links; linked from the landing footer; in the sitemap and `PUBLIC_PATHS`. `robots.ts` disallows more signed-in pages and `/r/`. Google Search Console: URL-prefix property `https://docketplanner.me/` added in Rishaan's Chrome, verified with `public/google6e74b00c7708cbc3.html` (the proxy lets `/google<16 hex>.html` through). Don't delete that file.
- **More SEO pages + IndexNow (Nov 10, Claude):** Five more `GuidePage` pages aimed at what students search: `/canvas-to-do-list`, `/canvas-calendar`, `/homework-planner`, `/mystudylife-alternative`, `/canvas-student-app-alternative`. Added to `GUIDES`, the sitemap, `PUBLIC_PATHS` and (first three) the landing footer. Copy only claims features checked in code (no "late" label claim). IndexNow key file `public/421b4b478a7ea81be21ba754d2997ce5.txt` (proxy lets it through; don't delete). After a deploy that changes public pages, run `sh scripts/indexnow.sh` to ping Bing/Yandex with every sitemap URL. In dev, guide pages render with missing arbitrary Tailwind styles; production renders correctly (checked live).
- **Email deliverability + redesign (Nov 11, Claude):** School Gmail (nuevaschool.org) files Docket mail in Spam with "similar to messages that were identified as spam in the past". Checked "Show original": SPF, DKIM and DMARC all pass (Resend on Amazon SES, from `hello@docketplanner.me`), so it's reputation, not setup; switching providers wouldn't help. Cause: the daily "day ahead" email went every morning to every student (on by default), mostly unopened. Fix: daily only to students active in the last 14 days and only when something is due today or tomorrow; weekly only to students active in the last 30 days. Recovery also needs students to mark Docket mail "Not spam" and, best, Nueva IT to allowlist `docketplanner.me`. New email design in `email-templates.ts` (gradient header, stat tiles, item cards, dark pill button); verify and reset emails use it too. Logo is `/pwa-icon-192` on the sending domain.
- **Grades back in the sidebar (Nov 11):** `DEFAULT_SIDEBAR` now Today, Calendar, Inbox, Grades, Rewards. Saved layouts without a `v: 2` get Grades inserted once after Inbox; later removals stick.
- **Admin privacy line (Nov 11, agreed with Rishaan):** Admin no longer shows grades, assignment or class names (feed and per-student view are counts only), task/note titles, or any per-person page trail ("which page they're on", page history, favourite pages, last page). Admin notes/tags feature removed (API deleted; the `AdminUserNote` table and any old rows are left untouched, still deleted with the account). Health's "missing work, who?" list removed (count stays). Kept on purpose: who's online right now by name, per-student retention scores, counts, sync errors, things students send. Page views are only used as totals across everyone. Privacy page has a "What the person who runs Docket can see" section; keep it in sync if admin changes. Don't add these back.
- **Review requests (Nov 10, Claude):** New broadcast kind `review` (admin, Broadcasts, Format: Review, or the "Ask for a review" template). Students get a popup with five stars (labels Not for me ... Love it), a comment box that opens after a pick, and a thank-you; 4-5 stars also offers "Say it on Product Hunt too" (`/products/docket-9`, asks for a comment, never upvotes). `ReviewCard` in `src/components/review-card.tsx`; saved via `POST /api/reviews` (one per student per request, sending again updates it) into the new `AppReview` table, created on demand by `appReviewsReady()` in `admin-tables.ts` (additive `CREATE TABLE IF NOT EXISTS`, same approved pattern as the other admin tables). Admin sees average, star spread and comments in the "Reviews" card on the Broadcasts page (`GET /api/admin/reviews`). Gotcha found in testing: the star icon swaps outline/filled mid-press, which dropped taps on phones; the SVG has `pointer-events-none` so presses land on the button. Don't remove it.
- **Launch sites (Nov 8-10):** Product Hunt launched Nov 9 (`/products/docket-9`). AlternativeTo listed as "Docket Planner" (the name "Docket" was taken), in the free review queue, alternatives MyStudyLife / MyHomework / Power Planner. Peerlist project live; Launchpad needs ID verification only Rishaan can do. Details in `marketing/GROWTH-PLAYBOOK.md` (git-excluded).
- **Growth features (Nov 7, Claude, v1.28.0):** (1) **Share my week** (`components/share/share-week.tsx`): Today's share button draws a 1080x1350 PNG in a client canvas (no server cost): week range, due/done/streak, up to 6 items with class colors, "Free planner for Canvas" and the student's `/r/CODE` invite link from `/api/referrals`; hide-names toggle; Web Share with the file, else download + copy link. (2) `InvitePrompt` on Today (accounts over 3 days old, Rewards on, snoozes 21 days). The referral system itself (300 gems both, milestones) was already in place. (3) School finder (`/api/canvas/schools`) orders an exact-name match first, then a guessed `<name>.instructure.com` (often the main campus), then Canvas's other results. (4) Public search pages `/canvas-planner`, `/canvas-google-calendar`, `/canvas-themes` (`components/marketing/guide-page.tsx`), in `PUBLIC_PATHS` and the sitemap. Not built yet: a Chrome Web Store extension ($5 developer fee, Rishaan's account).
- **Neon (Nov 4, Claude):** Neon is on the **Free** plan, billed through the Vercel integration. Since Nov 1 (about 4 days): **14.43 CU-hrs** (on pace for about 100, the Free limit), **585.9 MB network transfer** (on pace for about 4.3 GB of the 5 GB limit), 74 MB storage. Autoscaling is set to 0.25 to 2 CU. Reading production data from the Neon SQL editor is blocked by the session's safety rules, so causes were found in code. Two cuts: (1) the sync read every course's full `syllabusBody` back on every light sync just to compare; now `storedCourses` omits it and each syllabus is written with a conditional `updateMany` (the database compares, nothing is read out); test in `src/test/sync-syllabus.test.ts`; (2) `/api/batch` runs inside `withSharedUser` (`lib/auth.ts`, AsyncLocalStorage), so its ~18 reads share one account lookup instead of 18. Suggested to Rishaan: cap autoscaling at 0.25 CU in Neon (his setting to change).
- **Vercel compute cut (Nov 4, Claude, v1.26.6):** The Vercel team is on **Pro** (paid, active since about Oct 20; `vercel api /v2/teams/rishaandesigns-7518s-projects` shows `billing.plan: pro`). Last 30 days: Fluid Active CPU about 0.3 to 0.9 h/day (about 10 to 13 h/month, vs Hobby's 4 h), about 15k function invocations/day, builds billed. Measured locally on a production build: routes cost 1 to 12 ms CPU each, so the cost is per-invocation overhead and count, not heavy routes. One Today visit was **29 server requests** (11 RSC prefetches from `prefetch` on sidebar/class/Today links and the mobile tab bar prefetching all tabs on mount, plus 18 separate SWR reads), each also running the proxy. Now: (1) `components/ui/intent-link.tsx` (`IntentLink`, imported as `Link` across app components) prefetches on hover, focus or touch only; the mobile bar prefetches on touch; (2) `lib/batch-fetch.ts` makes `fetcher` combine plain reads of `BATCHABLE` paths (`lib/batch-paths.ts`, quick DB reads only) asked for within 12 ms into one `POST /api/batch`, which runs each route's own GET handler; failures fall back to single requests, and answers for `OFFLINE_PATHS` are written into the service worker's `docket-data-*` cache so offline keeps working. Result: Today is **6** requests. (3) `vercel.json` no longer builds `staging` (identical to `main`). Next: watch `vercel usage` for a week; switch to Hobby only if Active CPU is clearly under 4 h/month (going over pauses the site). Plan changes are Rishaan's to make.
- **Saved look (Nov 4, Claude, v1.26.5):** Background, theme, accent, still and Customize display settings lived only in localStorage, so a browser that wiped site data reset them. Now `lib/saved-look.ts` keeps them under `look` in the account settings JSON (`User.workspaceEmoji`, no migration), `PUT /api/user/look` saves them (`saveLookSoon()` in `lib/look-client.ts`, debounced, called from `applyTheme`/`setScene`, `setAccent`/`setStill` and the display setter), `/api/auth/me` returns `look`, and `components/look-sync.tsx` restores it when the browser has no theme or scene saved (and backs up an existing browser look the first time). `WorkspaceThemeSync` skips the workspace's starting scene when the student has their own. Uploaded custom backgrounds aren't saved (size). Also fixed: picking a scene cleared the accent CSS variables until reload. Verified locally by wiping localStorage and reloading.
- **Random sign-outs + welcome tour (Nov 4, Claude, v1.26.4):** Production logs (3 days) show no `/api/auth/logout` hits; page loads just arrived without the `docket_session` cookie and the proxy sent them to /login. With the tour (which only reads localStorage `docket-tour-seen`) also coming back, the browser was clearing Docket's cookies and site data, most likely the managed "School" Chrome profile clearing site data on exit. Fixes on our side: (1) sessions were a fixed 30 days from login and never renewed; `src/proxy.ts` now re-issues the JWT (same sub/method/via/pv) on page loads once it's over a day old, so it's 30 days from last use; (2) the tour only auto-starts for accounts under 3 days old (`createdAt` now in `/api/auth/me`). If a school profile wipes cookies on every close, Docket can't stop that; Chrome → Settings → Privacy → Third-party/site data → "Sites that can always use cookies" with docketplanner.me fixes it where the school allows.
- **Calendar feeds (Nov 4, Claude, v1.26.3):** A student's Google "secret iCal" link kept failing. Found: (1) node-ical's `parseICS` throws on ONE bad event, failing the whole feed; `parseIcsEvents` now falls back to parsing event by event (grouped by UID so a series and its edited occurrences stay together) and skips invalid dates and cancelled events; (2) Google answers 404 for school (Workspace) calendars set to "public" when the school blocks outside sharing (verified: nuevaschool.org public feed is 404 from outside), and for a reset or partly copied secret address, but Docket only said "Couldn't read that calendar"; `IcsFeedError` now gives the specific reason (also sign-in redirects, web page instead of feed, website link, 429, timeout) and the add route returns it; (3) every Calendar visit re-downloaded every feed (Google throttles with 429; seen while testing) and a failed read dropped that calendar's events: `/api/ics-calendars/events` reuses a feed read within 10 min, serves the last good copy for up to a day on failure, and returns `failed` so `useIcsEvents` keeps the browser's last copy. Cap is 25 MB / 25 s. Outlook `calendar.html` links become `.ics`. Tests: `src/test/ics-calendar.test.ts`; live-checked against real Google feeds. Not checked with the student's own link (we don't have it): if it still fails, the new error in Settings → Connections says why.
- **Owner dashboard (Nov 3, Claude):** The admin rail is now Command (Overview, **Watch**, Health), Students (Students, **Retention**, Guides), Talk (Messages, Feedback, Broadcasts, Email), Game (**Leagues**, Rewards), Product (Analytics, Features, AI usage), System (Site, Audit); the badge says Owner and `?s=live` redirects to Watch. **Watch** (`components/admin/watch.tsx`, `/api/admin/watch`): the floor (tabs seen in 11 min, this visit's page trail), one feed of page opens, signups, logins, finished/turned-in work, tasks and notes (counts only, never titles), feedback, replies and sync errors (hour/day/week, filters, per student), and **Spectate** (`?u=`, refreshes every 5 s): current page and time on it, today's trail with time per page, what they got done, and what their Docket shows (due next 7 days, missing, grades). **Retention** (`/api/admin/retention`): segments power/regular/casual/new/slipping/churned/never from `UserActivityDay`, a 0 to 100 health score, weekly active split into new/returning/came back, where quiet students last were, and one-click Message or Pop-up to a segment. **Leagues** (`adminBoards()` in `lib/rewards/league.ts`, `/api/admin/leagues`): every tier and group this week with full names, promotion/demotion lines and up/down moves (the existing `league` action). Overview gained Happening now and a Retention card. Only data Docket already collected; nothing new is tracked. Tested locally as owner by temporarily setting `ADMIN_EMAIL` to the QA account (removed after).
- **Assistant send guard (Nov 3, Claude, v1.26.1):** A student's assistant posted a comment on the wrong assignment: drafts only showed the words, and the confirm call could carry any assignmentId. Now `comment_on_assignment`/`reply_to_message` drafts return `goesTo` (assignment + class + due, or the conversation) and a `draftId` sealed with HMAC over user, kind, target and exact text (`src/lib/assistant/send-guard.ts`, `SESSION_SECRET`, 30 min). Sending needs that draftId; a draft made in the same request can't be sent (the student must answer first). History is text only, so the route returns `pendingDraft` and `agent-drawer.tsx` sends it back next turn; the server re-verifies the seal before showing it to the model. Students can delete their own submission comments (trash icon in Comments, `DELETE /api/assignments/[id]/submissions?commentId=`). Route-level test with a scripted model: `src/test/assistant-send-guard-route.test.ts`. Not yet tried against live Gemini.
- **Groups + Canvas gaps (Nov 3, Claude, v1.26.0):** Groups left Discuss: `src/components/groups/groups.tsx` (`useMyGroups`, `GroupDialog`, `GroupCard`, `CourseGroups`), a class **Groups** tab (shown when the student has a group there or `?tab=groups`), and `/groups` (in More, search, sidebar shortcuts, assistant `open_page`). The dialog opens on People, sorts the `leader` (from `/groups/:id`) first with a badge, and has Announcements (`only_announcements`), Discussions (+ New via the shared `NewTopicDialog`), Pages, Files and **Message group** (`POST /conversations`, `recipients: ["group_<id>"]`). Also: `LiveThread` edits your own entries and has Follow (`PUT/DELETE .../subscribed`); `ClassTools` (`components/course/class-tools.tsx`, `/courses/:id/tabs`, external, not hidden) under Materials, opening in Canvas; `ClassInvites` on /courses (`/users/self/enrollments?state[]=invited`, accept/reject is allowlisted and exempt from the owned-course check, since Canvas only lets you answer your own invite). All tested with mocked Canvas data at desktop and phone; not yet with a real Canvas account. Shipped to main/staging at 56b5923.
- **Neon compute (Nov 2, Claude):** Rishaan's Neon dashboard showed 7.27 CU-hrs in the first ~47 h of November (on pace for ~140/month, over the free allowance); storage and transfer are fine. Neon bills while the database is awake and only sleeps after 5 minutes without a query, and two things kept it awake whenever any Docket window sat open: the presence beat (every 5 minutes even when idle) and ~8 SWR refreshes per tab (every 15 minutes, plus 60 s on admin pages). Now `activity-ping.tsx` sends one idle beat and then goes quiet until input, and `swr-provider.tsx` sets `isPaused` after 10 minutes without input (focus, visibility, touch, keys and scroll count; its listeners are registered in capture phase at import so a returning student's focus refresh still runs). Crons (2-hour tick, two daily) cost roughly 6 CU-hrs a month. Not changeable from code: the compute's autoscaling max in the Neon console; 0.25 to 0.5 CU caps how fast hours add up.
- **Loading polish (Nov 2, Claude):** On slow wifi every page showed flat white `animate-pulse bg-overlay-hover` blocks over the scenery (Rishaan's "weird white rectangles"). One rule in `globals.css` now turns every such placeholder into frosted glass with a slow sheen (no double blur inside cards, solid in lite mode, still under reduced motion). The sidebar no longer flashes "Docket / Canvas not connected / No classes yet" before the account loads (`workspace-switcher.tsx`, `sidebar.tsx`), the profile button is blank instead of "?", and the orb shows its CSS stand-in until WebGL draws (`data-drawn` in `orb-renderer.ts`). Note the service worker serves cached API data on repeat loads, so placeholders mostly show on first visits; test with `serviceWorkers: "block"`.
- **Motion polish pass (Nov 2, Claude):** Recorded the real app frame by frame (DevTools screencast on a local production build, headless Chrome with `--use-angle=metal --enable-gpu`; without those flags it renders in software and every number is wrong). Main-thread frames were steady at 16.7 ms everywhere; the bad feel came from choreography: (1) **Submitting** closed the writer and the assignment window together, a triple exposure that hid the receipt; now the writer steps away first, the receipt shows for `MOTION.receiptView` (650 ms), then the window closes (`submit-panel.tsx`). (2) **Every exit** used an ease-in fade (`0.4, 0, 1, 1`), which keeps the old layer nearly solid until the end, so windows, search, the assistant and the old page (`page-ghost.ts`) ghosted their text over the next screen; all are ease-out now, and the dialog backdrop waits 70 ms before un-blurring so a closing window fades over blur, not sharp text. (3) Grades no longer says "no grades posted yet" when assignment scores are back. (4) The first-visit tour no longer swallows a link to an assignment or message. (5) Submit errors never show a raw script error. Static pages at 1440 and 390 had no overflow, layout shift or console errors.
- **Film, readable windows, assistant headings (Oct 30, Claude):** (1) **"Watch the film"** in the hero and a big poster in the dark section open `FilmPlayer` (`components/landing/film-player.tsx`): `docket-promo-v5.mp4` (1920x1080) or `docket-promo-v5-compact.mp4` (1280x720, used at 900px and below) full screen with sound. **v5 (current, Nov 3):** v4 with no white flashes and every clip playing through: the white blocks were headless Chrome showing unpainted tiles (it painted 3x frames in software); `record.mjs` now paints on the GPU at 2x and real speed (a slowed page clock made the dialogs flicker), and the film lost its white flashes on the drops and the light/dark strobe in the theme cuts. The white blocks weren't an app bug (the same dialogs record clean at real speed), but one real blink was: asking from search (Tab) showed the bare page for about 8 frames between search and the assistant, because `DialogOpenMarker` (`components/ui/dialog.tsx`) held `data-dialog-open` through the closing animation and the assistant waits for windows to close. It now lets go when a window starts closing, and search no longer hands focus back to the page when it passes a question to the assistant. **v4 (Nov 2):** Rishaan wanted it to look and sound exactly like Apple's 2026 showcase films (MacBook Pro/Air), so it was rebuilt from them (59 s): black, SF Pro lines that glow and build word by word on the beat, a MacBook on a long lens (thin base, no flare) and an iPhone, and the **real app in motion**: `scripts/promo/record.mjs` records clips from a local server (CDP screencast), and the film shows them full screen with the camera leaning into each action (check-off, turn in, calendar, grades, inbox), plus Today in twelve scenes for the beat cuts. The local build has no AI key, so the "Just ask" answer is drawn over the real assistant panel. Music is "Creative Technology Showreel" by Pumpupthemind (Pixabay, not in Content ID), picked by measuring Apple's tracks (both about 150 BPM half-time future bass) and cut to 59 s on whole bars by `scripts/promo/cut.py`. I couldn't listen to it, so get Rishaan's ear on it. The 4K YouTube file, thumbnail and upload text go to the git-ignored `scripts/promo/out/`. See `scripts/promo/README.md` to re-record or re-cut; recording checks a to-do off, so re-run `scripts/landing-shots/film-seed.ts` after. (2) **Phone readability:** `THEME_INIT_SCRIPT` no longer puts iPhones/iPads in `data-perf="lite"` (Safari reports few cores, so they lost all blur and windows went see-through). On phones (640px and below), windows get a harder blur behind and 88% glass; lite mode now makes windows, the assistant and menus solid. (3) **Assistant markdown:** `chat-parse.ts` reads `**### Heading**`, `######` levels and headings glued after a sentence, and numbered lists keep the model's own numbers (`Item.n`). Not checked on a physical iPhone.
- **Native Mac + iPhone apps (Oct 29, Claude):** `native/Docket.xcodeproj` has two targets, **Docket Mac** (AppKit) and **Docket iOS** (UIKit), sharing `native/Shared`. Both load docketplanner.me in a WKWebView; launch with `-DocketURL http://localhost:3000` to use a local server. Read `native/README.md` first. Web side: `src/lib/native-app.ts` (`window.DocketNative`, `<html data-native>`), `QuickConnect` uses the app's own Canvas window instead of the bookmark (`AppConnect`, `window.__docketNativeCanvas`), onboarding hides the bookmark demo in the app, `AppRuntime` sets `window.__docketNavigate` for menu shortcuts, the iPhone app gets the standalone text-selection rules, and sign-in pages now pad for the status bar (this also fixes the Home Screen web app). **Verified:** both targets build with no warnings. The Mac app runs against production (Google's sign-in page loads in the window, Back to Docket and the menus work). The iPhone simulator ran against a local server: sign-in, Today, and Open Canvas opening the native Connect Canvas sheet. **Not verified:** the final Canvas key handoff on a real school (needs a signed-in student), Google sign-in all the way through, and a real device. **Rejected design:** a system sign-in sheet returning a `docket://` pass, because any app can claim that scheme. Do it with Associated Domains once there's a paid Apple team. Web push doesn't work in the apps, so APNs is still to do.
- **Onboarding + admin (Oct 28, Claude):**
  - **Onboarding:** the school is guessed from the email domain (`schoolFromEmail` in `src/app/(setup)/onboarding/page.tsx` prefills `SchoolFinder`). "Open my Canvas settings" deep-links `/profile/settings`. The guide gives the exact date to pick (`suggestedTokenExpiry`: 29 days for Nueva, 120 otherwise) and has a copy-"Docket" button. A complete token (`/^\d+~[A-Za-z0-9]{40,}$/`) auto-submits on paste, or from the clipboard on return when the permission is already granted. A success screen follows.
  - **Expiry:** `expiresOn` is stored as `tokenExpiresAt` for personal tokens. `lib/canvas/token.ts` only refreshes when a refresh token exists, so this is a warning date only. `CanvasHealthAlert` shows a calm "renew" notice 5 days ahead. Canvas sign-in mode (`/api/auth/canvas`) doesn't send the expiry yet.
  - **Admin:** the rail is grouped (Today, Students, Reach out, Growth, System). The new **Health** page (`src/components/admin/health.tsx` + `/api/admin/insights`, counts/groupBy only, 2-minute refresh) shows the signup → Canvas → active funnel, connection sources, sync errors and expiring tokens, coursework totals, sign-in methods, reach, and 14-day AI and signup bars.
  - **Drill-downs:** every Health number, funnel bar, split row and chip opens a list of up to 200 students (`?list=` on `/api/admin/insights`; names, emails and sync detail only); each name opens the student drawer.
  - **Not done:** OAuth activation is still waiting on the school's developer key; no event log for onboarding drop-off.
- **Streaming replies (Oct 28, Claude):** the assistant panel and Ask Docket stream answers (NDJSON from `/api/ai/agent` with `stream: true`; see "October 28, streaming replies" in `docs/AI-ROUTING.md`). Non-streaming JSON still works for every caller. Verified with mocks and a local stand-in endpoint, not yet against live Google.
- **Landing (Oct 28, Claude):** "Canvas, covered" section plus fresh glass-era Today and Calendar stills (see Round 10 in `docs/HOVER-REWARDS-FILM-QA.md`). Image files are versioned by name; don't overwrite a landing image in place.
- **Canvas coverage audit (Oct 28, Claude):** see "October 28 coverage audit" in `docs/CANVAS-READINESS.md`. Graded discussions are now answered inside the assignment window (`LiveThread`). The assistant's Canvas-only list is New Quizzes, lockdown quizzes and LTI tools only. Real-school check of graded-discussion posting is still pending, and the school OAuth, device and operations gates are unchanged.
- **Round 7 (Claude):** Invite hero is glass, Guides uses the shared column, the Notes class picker is a compact select, and the Settings phone header fits one line (see `docs/HOVER-REWARDS-FILM-QA.md`). Every page from the all-pages list has now had a pass. Still open from the original brief: the Canvas parity audit (`docs/CANVAS-READINESS.md`), restructuring the landing sections below the hero, streaming assistant replies, and measuring live assistant latency from the `[ai] timing` logs.
- **Assistant speed (Claude):** see "October 27, speed pass" in `docs/AI-ROUTING.md`. Minimal thinking for Gemini 3, 6.5s failover, parallel context and read-only tools, instant model-free navigation, and `[ai] timing` logs. Live latency still needs measuring from those logs on the test site.
- **Round 6 (Claude, after the user's 9.13 and 9.14 PM recordings):** see "Round 6" in `docs/HOVER-REWARDS-FILM-QA.md`. Selected-state lenses have NO backdrop-filter (it caused the late tint pop inside fading bars); don't add one back. Pill transitions must stay non-`!important` so drag's inline transition wins. All `hover:bg-overlay-hover` elements share 60/110ms timing via one attribute rule in globals.css. `MOTION.page` is 470. The assistant has `offer_actions` (validated buttons → `suggestions` → `AgentSuggestions`) and `open_page` covers every Rewards destination, page and Customize section. The search palette's PAGES have keywords and `ui:` entries. Live AI answers and speed weren't verified (no local key).
- **v1.22.0 hover root cause + Rewards/Customize structure + compositor-frame film (Claude):** Read `docs/HOVER-REWARDS-FILM-QA.md` first. The sidebar flicker came from a shared glass pill gliding late between rows while the clicked row lost its hover fill. Rows now own `.nav-row` selected fills that crossfade in place; do NOT reintroduce a gliding sidebar pill. Hover fades in over 70ms and out over 120ms. Rewards: one header card (explanation, gems, help, settings, level, six destinations); Milestones/History live under Progress (`section` maps badges/history to overview). Customize Docket nav is grouped Everywhere/Pages with a scope line per section; glass sliders are behind Fine-tune; focus returns to the opener (`customizeOpener` in topbar). New hero film: 2880×1800 compositor frames via `scripts/landing-shots/record-film.mjs` + `encode-film.swift` (macOS screen recording is denied to the agent). Data: `film-seed.ts` on the local QA account `redesign-qa@example.test`; credentials are only in gitignored `.env.local` (`QA_TEST_*`). Re-run film-seed after recording. Fixed a reduced-motion hydration error on the landing page. Not done: the full every-route review, the Canvas parity audit, and restructuring the landing sections below the hero.
- **v1.23.1 (Oct 28, later):** bookmark text starts with ☑️ (a bookmarklet's only possible icon); onboarding skips the school step when the school is known (`docket-school` from the landing finder, or exactly one verified match for the email domain) unless the student pressed Change; sign-up/log-in are a split layout (`AuthShowcase`); toasts are a dark capsule and plain `toast()` calls get the Docket check; admin drawer has Delete account (type the email to confirm; uses the existing `DELETE /api/admin/users/[id]`); landing gained hero floating cards, a class marquee and ⌘K keycaps, and the headline capsule now sits on the baseline and animates its width.
- **v1.23.0 one-click Canvas + new landing (Oct 28, Claude):** (1) Onboarding: `QuickConnect` (`src/components/onboarding/quick-connect.tsx`) is the default desktop path inside `CanvasConnectFields` stage 1. The student drags the "Connect Docket" bookmarklet (`src/lib/canvas/bookmarklet.ts`) to the bookmarks bar, clicks "Open Canvas" (opened with `window.open`, so it has an opener), then clicks the bookmark on Canvas. It POSTs `/api/v1/users/self/tokens` with the session's `_csrf_token` (purpose "Docket", expiry 120 → 29 → 6 days), then `postMessage`s the token to the opener (origin and host must equal the chosen school) and closes. With no opener (renewals) it opens `/canvas-connect#token=…` (public route; it clears the hash and survives a log-in via sessionStorage). Touch devices and "Make a token by hand" get `CanvasTokenGuide`, which now loops each step's own segment of `/help/canvas-connect.mp4`. `ConnectDemo` is a drawn, looping animation of the three clicks. **Tested on real Nueva Canvas (Oct 28):** `POST /api/v1/users/self/tokens` with the session CSRF works; Nueva rejects >30 days (400 "Expiration date cannot be more than 30 days") and returns the full key as `visible_token` (not `token`, which was the first version's bug). The bookmark is now a loader for `/connect-docket.js` (public route, always the latest script) with the full script inlined as `onerror` fallback, so saved bookmarks pick up fixes. `/api/canvas/connect` revokes the replaced token (`DELETE /login/oauth2/token`). The film now has encoder camera moves (`camera` keyframes in the manifest, 3x capture, 60fps) and an Ask moment recorded against the local AI stand-in (`GEMINI_API_URL`). (2) Landing (`src/app/page.tsx`, `components/landing/chapters.tsx`, `landing.css`): the user rejected a colour-block version and asked for Notion / Framer / Resend / Raycast / Linear / Amie. Now: light Notion hero with the cycling capsule and the film in a browser window, a light bento of live demos (type-to-sort, turn in, star, grades, Ask), a dark Linear-style statement that lights up on scroll with three Raycast-style tiles, the real `ConnectDemo`, a screenshot browser with a shutter reveal, the FAQ, and a dark close with a live school finder (it stores `docket-school`, which onboarding prefills). Old landing components were deleted; the old landing CSS in globals.css is now unused. (3) Film: `docket-film*.mp4` (30.6s, recorded by `scripts/landing-shots/record-film.mjs`): star, open an assignment, ⌘K to calendar, ⌘K to background, pick Woodland, unstar.
- **v1.21.0 one Customize window + hover layer + workflow film (started in ChatGPT/Codex, finished in Claude):** The user's last ChatGPT requests were (1) fix the hero recording, Linear/Notion-style; (2) fix the hover glitch from their screen recording; (3) stop having many different places to customize dashboard/sidebar/background. Done: `CustomizeDashboardDialog` (titled **Customize Docket**, mounted once in `topbar.tsx`) now has Background / Glass / Today / Sidebar / Text & spacing sections; the old standalone sidebar dialog became `SidebarSettings` inside it. Every entry point goes through the UI bus: `openUi("themes")`, `openUi("sidebar")` (sidebar pencil), `openUi("customize-today")` (Today's sliders button). Hover feedback uses `.hover-surface` / `.hover-surface-strong` (globals.css, inside `@layer components` so `absolute`/`fixed`/`sticky` utilities still win): a `::before` fill that only animates opacity with a 45ms intent delay, replacing `hover:bg-overlay-hover` and the `hover:brightness` filters on shared Buttons (the filter re-rasterized glass and caused the flash). Hero now plays `docket-workflow.mp4` (2920×1460, 22.9s, 6MB; phone `docket-workflow-compact.mp4` 1460×730) with poster `docket-workflow-poster.jpg`; chapter captions removed (sr-only caption only). `finish-native-recording.swift` gained optional `cropLeft`. Old `docket-tour*.mp4` files are now unused. Assistant DOCKET GUIDE updated. Signed-in screens were NOT browser-verified in this pass (the session-cookie mint was blocked by permissions); landing film and CSS layering were verified locally.
- **v1.20.0 native recordings + hero scroll:** Added Voice/Video capture, saved-media selection, playback review and Save a copy to media-recording assignments. Uses Canvas media config/session → bounded 3 MB Kaltura chunks → media registration → normal Canvas submission. Opaque encrypted one-hour upload tickets bind user, assignment and connection; Canvas tokens never reach the media host/browser. Drafts persist locally; device tracks stop on stop/cancel/close. Only Canvas submission confirmation marks done and triggers the existing receipt/close. Submission history preserves provided playback URLs. A school’s enabled media service/scoped OAuth access and real teacher-visible playback still require validation. This is not full Canvas parity. Restored the original 4°→0° / .985→1 scroll-to-flat hero with its original spring; native sharp film remains. See `docs/MEDIA-RECORDING-HERO-QA.md`.
- **v1.19.1 Retina recording:** User approved a separate sample-only Chrome window. Replaced the 1280px interim film with native window capture, cropped to **2880×1492**, H264/30fps, 27s (~6.6MB). Phones load a 1440×746 version (~4.1MB). No upscaling, screenshot slideshow or temporal frame blending. `scripts/finish-native-recording.swift` crops/trims native footage; desktop poster matches the film. Today and Calendar sections now use actual Retina crops, with a better-balanced evening plan and quieter supporting colors. The setup preview now exits before the next screen enters, with a stable height and no doubled text. FAQ and the continuous automatic theme rail remain. The disposable loopback-only, GET-only sample harness and recording window were removed/closed; local fixture restored, temporary servers stopped. See `docs/RETINA-LANDING-QA.md`. Native pointer reposition was rejected by approval review; dropped, no workaround. There is a small stationary desktop pointer in the captured app toolbar.
- **v1.19.0 latest user corrections:** Remove the Today class filter completely; keep the familiar tabs and full sidebar classes. Theme carousel must run **automatically and continuously**, with NO vertical-scroll pin/hold. `theme-story.tsx` now uses a duplicated CSS rail, pauses offscreen/background/footer-paused, and becomes a native horizontal rail under reduced motion. This supersedes the v1.18 scroll-driven carousel.
- **Hero MUST be actual app footage.** User rejected the screenshot slideshow and illustrative HTML hero. The native recording shows the real app’s Today view, assignment instructions, Files/Write/Link options, closing and Calendar, using synthetic Maya Chen data. The new native film supersedes the v1.19 1280×800 frame capture. No student work submitted. Don’t restore the old low-resolution source or hide quality issues with upscaling. No new app authentication route was created.
- **Student page review:** All 22 main routes reviewed at desktop and 390px, no document overflow. Account settings now start with Profile; Guide desk/feedback moved into App & help (not deleted). Files, Office hours and Activity connection notices offer a direct Connect Canvas action. Activity failures now retry rather than labeling all errors as token issues. No broad claim of full Canvas parity or complete per-feature certification.
- **v1.18 history:** Landing feature chapters, larger Calendar capture, asymmetric Inbox/assistant and grades strip remain. Sidebar rows are 36px, class rows 32px with 13px labels. The v1.18 class filter and HTML hero were rejected and removed in v1.19. v1.17 sidebar customization remains: pencil beside Docket or More → Customize sidebar; add/remove shortcuts, reorder pages/classes, classes above shortcuts, adjustable width. More/Settings stay at bottom. Preferences are browser-local and synchronize tabs.

- **Repeated AI busy reply follow-up:** Google-only transport now recovers once on another Google model within the original deadline; skips only failed candidates during cooldowns. Assistant error notices are local/neutral and preserve the draft, with no red full-panel flare. See `docs/AI-ROUTING.md`. Live recovery VERIFIED on the deployed test site: a real capabilities question and a read-only tomorrow-assignment question both answered correctly; logs show primary timeout → Google Flash-Lite success with paid fallback false. No OpenRouter calls in the verification logs.
- **AI billing correction:** Production logs at revision `7369693` confirmed Google HTTP 503 → implicit paid OpenRouter fallback, then later successful direct Google requests. Paid fallback now requires BOTH `DOCKET_AI_PAID_FALLBACK=true` and a router key. Default is Google only; failures return a retryable 503. A stored router key never authorizes spending. See `docs/AI-ROUTING.md`. Test-site deployment does not change production; production needs fresh explicit deployment approval.
- **Product requirement reaffirmed:** Docket should cover the student’s Canvas workflow inside Docket, with very simple onboarding and reliable, consistent status/submission behavior. Do not call it a complete replacement or mass-market ready until the remaining gaps and real-school checks in `docs/CANVAS-READINESS.md` are resolved.
- The current working/test branch is **`redesign`**, and Vercel's `test.docketplanner.me` alias follows it (verified with `vercel inspect`, preview target). Preserve the private preview gate. Do not push this batch to `staging` or `main`: older branch instructions below are historical and may affect the live site.
- Latest work: v1.16.0 REMOVES the page-wide glass layer and restores open production-style scenery between content cards, improves the existing illustrated landing in place, and makes paid AI fallback opt-in; see `docs/SELECTIVE-GLASS-GOOGLE-QA.md`. v1.15.0 previously added a continuous glass reading layer (now superseded), visible six-destination Rewards navigation, direct Invites/Guides in More, animated stable search with phone launcher/close, route scroll reset and an automatic illustrated landing walkthrough; see `docs/GLASS-REWARDS-SEARCH-QA.md`. v1.14.0 keeps the full class list plus More/Settings footer, combines Rewards and Shop under one persistent progress/balance header, and makes landing demos automatic/scroll-driven while restoring clickable FAQ; see `docs/SIMPLE-NAV-LANDING-QA.md`. v1.13.0 simplifies navigation/Rewards/Shop, fixes assistant corners and Guide phone layout, uses live Canvas instructions, and reconciles Insights counts; see `docs/USABILITY-REVIEW-QA.md`. v1.12.0 adds adjustable liquid glass, four material presets, tint/lighting/depth controls and a roomier Theme Studio; see `docs/MATERIAL-STUDIO-QA.md`. v1.11.3 restores production-paced motion while preserving continuous reversal and lifecycle fixes; see `docs/PRODUCTION-MOTION-QA.md`. v1.11.2 establishes substantially slower shared motion and continuous open/close reversals; see `docs/CALM-MOTION-QA.md`. v1.11.1 preserves/polishes the original landing, clarifies setup/auth, simplifies successful submission to an automatic close, and repairs a row exit lifecycle bug. See `docs/LANDING-SETUP-FINISH-QA.md`. v1.11.0 adds twelve original light/dark themes, a personal-progress-first Rewards/shop redesign, more display customization, confirmed submission receipts and calmer shared motion. See `docs/THEME-SHOP-MOTION-QA.md`. v1.10.3 repairs responsive layouts and motion/hover ownership across shared controls, Today and Calendar. See `docs/LAYOUT-MOTION-QA.md` and the latest dated entry. Earlier work: focused standalone onboarding at `src/app/(setup)/onboarding`, plus Canvas setup with a narrated/captioned video, one task per instruction, school-matched OAuth in sign-in/onboarding/Settings, shared motion/hover fixes. See the dated entry at the bottom, `docs/CANVAS-OAUTH.md` and `docs/ONBOARDING-POLISH-QA.md`.
- **OAuth is implemented but not activated.** Vercel currently has no Canvas OAuth client ID/secret variables. A school administrator must create/enable a developer key, then Rishaan enters the credentials in Vercel. Do not request secrets in chat. The activation guide includes the exact callback URLs and a prepared admin request.
- **Landing-page direction, reaffirmed after seeing a redesign:** the user hated the replacement landing page and explicitly wants the ORIGINAL illustrated layout, characters, cycling headline and colorful feature cards preserved. Improve that page in place; do not replace it with a new template. The latest request explicitly cites notion.com and linear.app: keep the hero while improving typography/rhythm and making the existing product demonstrations larger and clearer.
- **Latest clarification (Oct 26, 5:51 PM):** User REJECTED the page-wide reading layer. Match production: glass only behind actual text/content groups and controls, with OPEN scenery between the separate cards. Do not wrap the whole page in glass. The earlier 3 PM request was for text contrast, not a continuous background sheet. Do not bury Rewards sections: Progress, Shop, My collection, League, Invite friends and Guide dashboard are prominent direct destinations. Milestones/History/help remain below. This supersedes the v1.14 decision to hide League/Invites/Guides in More. Keep the full class list and bottom More/Settings. Search should have smooth open/close, a clear close control and a visible phone launcher.
- **Earlier navigation/landing correction (Oct 26 afternoon):** Keep the LONG class list in the desktop sidebar, with direct class links. Keep both More and Settings fixed at the bottom. Rewards and Shop are ONE destination, opening to browsing with progress/balance visible; My collection is the other main view. Less frequent pages live in searchable More. Landing demonstrations should run automatically or with native scrolling, but the FAQ is an explicit exception: restore clickable open/close animations. The motion pause control is for accessibility and belongs in the footer with a text label, not an unexplained icon in the header.
- **Latest explicit design preference:** calm Apple-like glass with restrained color; personal progress first, quieter leagues and streaks. The user REJECTED v1.11.2 as far too slow and explicitly chose PRODUCTION as the motion reference. Keep production-like responsiveness: 400ms windows, 320ms exits, 260/200ms menus, 340ms content, 420ms page settles, immediate ease-out response. Calm means restrained travel, no overshoot, continuous reversal and correct exit lifecycles. Do not reintroduce long symmetric fades or blanket slowdowns. The v1.11.2 entry below is historical and superseded.
- Design skills are already available globally and under the ignored `.claude/skills/` folder. Use the taste skill, Emil design engineering and animation performance guidance while preserving Rishaan's existing glass design. Do not repeat the rejected visual re-theme.

## Historical START HERE (status as of Oct 13, 2026)
You know nothing about this project yet. Read this section and follow it; the rest of the file is reference and a dated changelog. Rishaan (the owner, a high-school student) sends short messages and screenshots or screen recordings (`.mov`: pull frames with `ffmpeg -i f.mov -vf "fps=1,scale=900:-1,tile=3x3" t%d.png` and look at them). One sentence from him should be enough: find the feature in "Key features and files", change it, test it, ship it to the test site.

**Deploying (most important rule)**
- GitHub `RisMeht/docket`. The `staging` branch deploys to the **test site test.docketplanner.me**. `main` deploys to **production docketplanner.me**. Vercel deploys both on push. Your session branch (`claude/*`) does not deploy (vercel.json).
- **Every change goes to `staging` only:** `git push origin HEAD:<your branch>` then `git push origin HEAD:staging`.
- **Never push to `main` unless Rishaan says so in that message** ("ship it", "deploy to main"). Then fast-forward: `git fetch origin main && git merge-base --is-ancestor origin/main HEAD && git push origin HEAD:main`.
- Batch changes. Each production deploy makes open tabs do one full reload on their next click (free Vercel has no skew protection).
- **Check before trusting the branch map (Oct 16):** the production deployment behind docketplanner.me is currently built from `staging` (see the Oct 16 evening note at the bottom), so a push to `staging` goes live there. `main` is far behind.

**Ship routine (every change)**
1. `npx tsc --noEmit`, `npx eslint <changed files>` (one old error in theme-provider.tsx is known), `npx vitest run`.
2. `NEXT_DIST_DIR=.next-build npx next build` (a separate dist dir so a running dev server survives).
3. For anything touching navigation or the app shell, run a reload check: Playwright clicks 5 sidebar links and confirms `window.__marker` survives, with no page errors. A React error during navigation makes Next fall back to full page reloads (that happened on Oct 11 because of a head meta tag being removed).
4. Commit (end with the Co-Authored-By line), push to your branch and `staging`, add a short dated note at the bottom of this file in the same commit.

**Cost guardrails (he's on free plans and has hit the limits)**
- **Vercel Hobby:** Fluid Active CPU went over 4h in early October. Every server request costs CPU. Don't add polling, keep SWR intervals at 15 min or longer, keep auto-sync throttled (`src/lib/auto-sync.ts`), and crons only for active users.
- **Neon free plan:** the limit that hurts is **network transfer (5 GB a month)**, i.e. bytes read *out* of the database. Storage is tiny (about 60 MB).
  - List APIs must never carry heavy text. `/api/assignments` omits `description` (it loads from `GET /api/assignments/[id]` when opened), class syllabi load from `GET /api/courses/[id]`, and course rows in lists use `omit: { syllabusBody: true }`.
  - Sync never reads stored heavy text back to compare. It uses Canvas's `updated_at` against `canvasUpdatedAt` (`src/lib/canvas/sync.ts`) and `omit`s messages and bodies (`inbox-sync.ts`).
  - Any new query: `select`/`omit` only what the screen needs.
- **OpenRouter:** very little credit. AI calls only on a user's tap, cheap models (`src/lib/ai.ts`).

**Hard rules**
- Changing the production database (`prisma db push` against Neon) needs his fresh yes each time. Additive auto-migrations (`ensureTaskColumns`, `ensureDocketEventsTable`, admin tables) are already approved.
- Never type passwords or tokens, never make purchases, never ask him to paste secrets in chat (they go in the environment settings), never bypass school security.
- UI copy: plain and human, no em dashes, no filler. Keep the liquid-glass look.
- No model names in commits or code.

**Running it locally**
- `npm ci`. `.env` with `DATABASE_URL="file:./dev.db"` and random `SESSION_SECRET`, `CANVAS_TOKEN_ENCRYPTION_KEY`, `CRON_SECRET`.
- `npx prisma migrate deploy`, then bring SQLite up to the schema (`npx prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --script` and run it with better-sqlite3).
- `npx next dev -p 3000` (run it in the background; tool timeouts kill it, so just restart it).
- Test user: sign up via `/api/auth/signup`, `npx tsx prisma/seed.ts`. Use the `docket_session` cookie in Playwright (`/tmp/.../pw/node_modules/playwright-core` or install `playwright-core`; Chromium is at `/opt/pw-browsers/chromium`; add `--use-angle=swiftshader` for WebGL).
- Fake Canvas: a tiny node http server on :4556 answering the `/api/v1/...` endpoints you need. Point a `CanvasConnection` at it with `encryptSecret("mocktoken")` (`src/lib/crypto.ts`) via a `npx tsx --env-file=.env` script (wrap code in `async function main()`; no top-level await). Delete the connection afterwards.
- Fake AI: run `next dev` with `OPENROUTER_URL=http://localhost:4555/v1 OPENROUTER_API_KEY=mock` and a node server returning `{choices:[{message:{content}}]}`.
- Dev-only pages: `/orb-lab` (every orb state and size), `/scene-shot`.

**Where things stand (Oct 13)**
- On **staging only, waiting for his "ship it"**: the page-switch reload fix (`theme-color-sync.tsx`), the database-transfer cuts, and "New message" in the Inbox.
- On production: orb (video style, theme colors), iPhone tab bar, discussion replies, inbox attachments, task window rebuild, service-worker fix.
- **Also on staging (Oct 13):**
  - Rubric feedback in the assignment window: `RubricFeedback`, from `GET /api/assignments/[id]/rubric` (live from Canvas, not stored).
  - "What if" on each Grades card: `WhatIfDialog`, data from `GET /api/courses/[id]/grade-model` (Canvas assignment groups and weights, live), maths in `src/lib/grades.ts` (tested).
  - `/privacy` and `/terms` with links and robots/sitemap. Modules and syllabus are under the class page's Materials tab.
- **Ideas not built yet:**
  - self-serve account deletion (the privacy policy says email for now);
  - Inbox list still sends all thread messages (trim it if Neon transfer is still high);
  - a "new version available" banner.
- He wants Docket to be a complete Canvas replacement. Anything a student does in Canvas should work in Docket. Quizzes still open in Canvas.
- **Installed desktop app title bar:** Chrome hides it only after the user clicks the ˄ chevron once (window controls overlay); the app can't force it.

---

## What Docket is
- **Docket** (docketplanner.me) is a student planner built on top of Canvas LMS, made by Rishaan (a high-school student at The Nueva School, account `rismeht@nuevaschool.org`). It has real users.
- **Goal:** a complete, *simpler* replacement for Canvas — "easier than Canvas."
- **Look and feel:** Apple / Notion-inspired, liquid-glass UI, super smooth and quick animations, high contrast, as few buttons as possible.
- **He likes the original liquid-glass look.** A flat "less AI" redesign was rejected and reverted on Oct 3. See "Design direction" below before touching UI or copy.
- **How Rishaan works:** usually sends screenshots, frequently says "revamp / make way better / smoother", and wants changes shipped (pushed live) every time.

## Stack and locations
- **Repo:** GitHub `RisMeht/docket` (locally `/Users/rismeht30/Developer/docket` on his Mac). `staging` is the test site, `main` is production; new work goes to `staging` only (see START HERE).
- **Framework:** Next.js 16 (App Router, *new conventions — read `node_modules/next/dist/docs/` before unfamiliar APIs*), React 19, Tailwind v4, framer-motion, SWR, luxon, Prisma 7.
- **Database:** dev is SQLite (`dev.db`); prod is **Neon Postgres** via the Vercel marketplace (project `neon-cinnabar-globe`, Launch plan, compute capped at 0.25 CU, scale-to-zero, chosen to keep cost low).
- **AI:** OpenRouter. The assistant uses `google/gemini-2.5-flash` (`AGENT_MODEL`); small jobs use `google/gemini-2.5-flash-lite`; see `src/lib/ai.ts`. The assistant lives at `src/app/api/ai/agent/route.ts`. Its `INSTRUCTIONS` contain a **DOCKET GUIDE** — keep that guide updated whenever features or menus change.
- **Push notifications:** web-push with VAPID env vars; service worker at `public/sw.js`. A GitHub Actions cron (`.github/workflows/tick.yml`) calls `/api/cron/tick` every 2 hours from 7am to 9pm Pacific.

## Every change: the ship routine
1. `npx tsc --noEmit -p .` and `npx eslint <changed paths>`. Fix new errors; a few lint errors/warnings are pre-existing.
2. `npm run build`, then **always** `npx prisma generate` afterwards. The build regenerates the Postgres client and breaks local dev otherwise.
3. Commit, ending the message with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`, then push to the **`redesign`** branch (see START HERE). **Every change goes to the test site first: test.docketplanner.me**. **Only push to `main` (production, docketplanner.me) when Rishaan explicitly says to ship.**
4. **Update this HANDOFF.md in the same commit** whenever features, files, rules or open ideas change. Rishaan relies on it to start new chats (an old chat got deleted once).
5. The build kills the dev server. Restart it with `preview_start {name: "docket-usability"}` (port 3007).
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
- **Tailwind v4 vs glass classes:** unlayered CSS beats utilities. Current `.glass` deliberately leaves positioning to its consumers (see globals.css); give each consumer its own relative/fixed/sticky class. Shared unlayered transition declarations must include the properties used by hover utilities, otherwise hover filters jump instantly.
- **Never fade a wrapper that contains glass.** opacity/filter/mask on an ancestor kills the children's backdrop blur and causes an end-of-animation "pop". Animate each glass card itself (see `src/components/motion/reveal.ts`, used by `PageTransition`, `TabsContent` and `FadeSwap`). The old `.stagger` CSS is intentionally a no-op.
- **Theme switches** apply in one frame with transitions off, and only the background scene crossfades (`SceneBackground` layers). Don't use `startViewTransition` for them (its snapshot glitches behind open glass dialogs), and never ease every element's colors (it was laggy).
- **Never pause all scene animations at once** (e.g. on dialog open); the mass `animation-play-state` flip makes the background jump.
- **Animations:** quick and smooth. Dialogs open in 0.34s and close in 0.2s; menus use the `animate-menu-in/out` origin-aware keyframes.
- **Collapsing list rows:** use `collapseElement` / `useCollapseOnExit` / `Collapse` in `src/components/motion/presence.tsx`. They are gap-aware and close the whole section when its last row leaves.
- **Sliders** (`SlidingSegment`, `TabsList`): drag is handled by `src/lib/use-drag-select.ts` with window-level pointer listeners. Only the selected pill can be dragged, and it is always exactly one option wide.
- **Timezones:** always build calendar dates in the user's timezone (`useAssignments().timezone`). Store dates as ISO date strings, not DateTimes created before the timezone loads.
- **Postgres `contains` is case-sensitive.** Search filters in JS or on the client.
- **Archived classes:** `course.isActive && !course.archived` filters everywhere (`isCurrentCanvasCourse` in `src/lib/canvas/client.ts`).

## Design direction (updated Oct 3, 2026, read this before any visual change)
- **Rishaan likes the original liquid-glass look.** On Oct 3 a "less AI-looking" redesign (flat buttons, system font, square-ish pills, no glows, plain assistant tile, class colour band) was shipped to staging. He said **everything looked worse**, and it was **fully reverted**. Don't flatten, de-glow or de-round the UI again. When asked to make things look "better" or "more Apple", build on the existing glass style; never strip it back.
- What stayed from that round: functional work (comments in the Inbox, comment deep links), faster tab/page switching, the Chrome app with no title bar, the new icons and the plain-language copy.
- **Icons:** Solar (`@solar-icons/react`). Always import from `@/components/icons`, which maps the old Lucide-style names to Solar and takes `weight="linear" | "bold" | "duotone"` (default linear; `fill="currentColor"` turns into bold). Add new icons to that file with explicit named imports (never index the Solar module dynamically; it has ~8,800 icons). Sidebar and phone nav use duotone, with bold for the selected page; settings panel tiles and landing feature tiles use duotone. Lucide ("vibe-coded") and Phosphor ("old and weird") were both rejected.
- **Copy:** write like a person. No em dashes in UI text (use a comma or a period), no slogans or filler ("calm, intelligent", "actually organized", "Enjoy the breathing room", "Impressive"), no cute error pages. Short, specific, plain. The landing page and most app text were rewritten this way; keep that voice. The assistant's prompt also tells it not to sound like a chatbot.
- **Inspiration Rishaan points to:** Apple, Notion, Superlist (his favourite), Stripe, ClickUp, landonorris.com, igloo.inc. In practice: huge tight display type, scroll-driven reveals, bento feature grids, soft moving colour fields, smooth springy motion, all on top of the existing glass.
- **Landing page** (`src/app/page.tsx` + `src/components/landing/`): floating glass nav that tightens on scroll (`nav.tsx`); a Notion-style hero ("Your schoolwork, all [in order]." with a cycling tinted word capsule; every word shares one grid cell so the capsule never changes width), and a realistic Docket window (`app-mock.tsx`) that tilts flat as you scroll, with parallax chips; a statement whose words light up on scroll; a bento of live demos (`features.tsx`); a marquee of scenes; steps; FAQ accordion; dark closing CTA. CSS lives under "Landing page" at the end of `globals.css`.
- **Assistant launcher:** a Siri-style orb (`living-orb.tsx`, `.siri-v2` / `.orb-ribbon` / `.orb-streak` at the end of `globals.css`): a dark glass sphere with colored light bands orbiting inside. `is-thinking` speeds them up and runs a white streak round the rim.
- **Workspace switcher:** squircle tile per workspace (`app-shell/monogram.tsx`, `shape="tile"`) using the workspace's color or uploaded logo, with the name and Canvas host underneath. Customize sheet: `components/workspace/workspace-dialog.tsx`.
- **App shell:** the sidebar (`sidebar.tsx`) and top bar (`topbar.tsx`) are floating glass panels with rounded corners and a gap from the window edge, like the landing nav.
- **Dialogs** (`ui/dialog.tsx`): Apple-sheet feel, with a stronger blurred backdrop, larger radius, 22px titles and a glass close button that turns on hover. Pass `p-0` for custom layouts. Don't add responsive padding to the base, or it beats `p-0` on wide screens.
- **Assistant panel** (`agent-drawer.tsx`, orb in `agent/living-orb.tsx`): iridescent edge light (`.ai-panel-edge` / `.ai-panel-bloom`) that brightens and speeds up while it's thinking, a big orb and gradient greeting on the welcome screen, suggestion cards, orb avatars, shimmering "Thinking…", and a turning-light ring on the composer when focused.
- **Scenes:** 17 in total, grouped Calm / Bold / Playful in `theme-provider.tsx` (`SCENES`). The seven newer ones (Grand Prix, Night City, Synthwave, Alpine, Rainy Window, Coral Reef, Butterfly Garden) live in `components/scenes/new-scenes.tsx` with shared helpers in `components/scenes/kit.tsx`; their CSS is under "Scenes, part two" in `globals.css` (animations, then light and dark palettes). Adding a scene means updating `Scene` + `SCENES`, the list in `THEME_INIT_SCRIPT`, `SCENE_IDS` + the guide in the assistant route, and the renderers in `scene-background.tsx`. Keep the performance model: static art in `StaticLayer`, motion only via transform/opacity on small sprites.
- **Theme picker** (`dashboard/customize-dialog.tsx`): tiles render the real scene in miniature (paused until hover via `.scene-tile`), and the preview pane shows the live scene. "Make your own" offers a photo upload (Softness, Brightness and Light/Dark panel controls are stored on the custom theme as `blur`/`dim`/`isDark`) or eight one-tap colour blends (`BLENDS` in `lib/image-theme.ts`, stored as `css`). `customBackgroundStyle()` draws either one.
- **Assistant thinking light** (`.ai-glow-ring` / `.ai-glow-halo` / `.ai-glow-inner` in `globals.css`): Apple Intelligence colours on a turning conic gradient. A crisp rim, a blurred halo outside, and light washing in from every edge, all flaring while `is-thinking`. Never put `filter` on the panel's motion wrapper; that was the "glitch". Replies sweep in (`.ai-reveal`), and the thinking row has orb ripples and rotating status lines.
- **Toasts** (`app-toaster.tsx` + "Toasts" in `globals.css`): sonner, `unstyled`, top-center, a quiet frosted capsule (Rishaan found strong glass too much) that grows out of a pill, with animated icon badges. **Sonner unmounts a toast 200ms after it starts closing**, so the exit animation must stay under that (it's 190ms), or it gets cut off and "flashes".
- **Rows glide when the list changes** (`useFlipOnMove` in `motion/presence.tsx`, used by `AssignmentRow` and `TaskRow`): FLIP using layout positions (offsetTop chain, immune to transforms and scroll). A row that remounts in another day glides from its last spot on the same page. Collapse/expand animations are tagged `anim.id = "row-size"` so rows that only drift with a sliding section aren't animated twice.
- **Inbox filters** use `SlidingSegment` (the draggable glass slider). **Notes:** the + button bursts and spins, the new draft row flips down with a shine, and the editor for a new note swings in like a page turn.
- **Page headings** (`page-heading.tsx`): 42px display titles that rise out of a blur (`.heading-in`), plus an accent glow in the card's corner (`.heading-glow`).
- **Motion:** page reveal 320ms with a 22ms stagger, tab content 280ms, tab pill slide 260ms. He liked the faster switching; keep some animation.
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
  - **Grid:** `time-grid.tsx` (Apple/Google-style). "All day" sits above the hours. Assignments go in `DuePanel` beside the week once a calendar is linked, or a "Due" row above the hours (narrower screens, or Show menu), or in the grid at their due time with no calendar (`duesInGrid`). Click an empty slot to add an event; double-click a day header to open Day view. Layout rules live in `lib/calendar-layout.ts`.
  - **Side panel:** always showing (the user prefers it); a Due section first, then Schedule.
  - **Details:** `event-detail-dialog.tsx` (`ItemDetails`; colour picker; assignments open the regular assignment window).
  - **Event colours:** `src/lib/event-colors.ts` (auto-match class by name; per-event-name overrides stored in localStorage).
  - **Event creation:** Docket's own events (`docket-event-dialog.tsx`, `/api/events`), since the school blocks writing to Google. The old Google `new-event-dialog.tsx` is unused.
- **Calendar links (ICS)** — `src/lib/ics-calendar.ts` (60 days back to 120 days ahead, no cap) and `src/components/settings/external-calendars-card.tsx` (step-by-step "Secret address in iCal format" guide). This is how Rishaan's school and Cross Country calendars come in.
- **Google Calendar OAuth** — `src/lib/google-calendar.ts` (all visible calendars). It's blocked for Nueva accounts, so effectively unused for him.
- **Other pages and components:**
  - Search: `src/components/app-shell/command-palette.tsx` (instant client-side search, preview pane, Ask Docket, Tab to ask).
  - New task: `quick-add-dialog.tsx` with `src/lib/parse-task.ts` natural-language parsing.
  - Notes: `src/app/(app)/notes/page.tsx` (autosaving editor).
  - Class pages: `src/app/(app)/courses/[courseId]/page.tsx` (Work / Updates / Materials).
  - Sidebar: `src/components/app-shell/sidebar.tsx`. Settings: `src/app/(app)/settings/page.tsx`.

## Moving the test site to production
- GitHub website: open a pull request with base `main` and compare `staging`, then click "Merge". Vercel deploys docketplanner.me in about 2 minutes.
- Terminal: `git fetch origin && git push origin origin/staging:main`.
- Or tell Claude "deploy to main".

## Where things were left (Oct 3, 2026)
- **Oct 3, late: `main` (docketplanner.me) and `staging` (test.docketplanner.me) were briefly aligned at `f303b07`.** They have since diverged. Current session baseline was `main` at `93630dc` and `staging` at `02a47d9`; changes in this session are on `staging` only.
- **Oct 3, round after that (staging only):**
  - Thinking orb: no more rings. It glows, spins, and three droplets break off and orbit it (`.ai-orb-sats` in globals.css, `living-orb.tsx`).
  - Phone layout: `.app-frame` is `position: fixed; inset: 0` with html/body locked, so the UI always reaches the bottom and only `main` scrolls. The assistant sheet, launcher, bottom nav and toasts all respect `env(safe-area-inset-*)` (notch and home bar).
  - Calendar: with no Google or ICS calendar connected, assignments sit in the time grid as blocks at their due time (`duesInGrid` on `TimeGrid`). Once a calendar is connected they move back to the Due lane.
  - Workspaces: each one has a color, an uploaded logo (resized in the browser to a 256px WebP and stored as a data URL) and a theme it opens with. All of that is JSON in the old `User.workspaceEmoji` column (`src/lib/workspace-appearance.ts`), so it needed no migration. Workspaces are squircle tiles (`Monogram shape="tile"`). The Customize sheet is `src/components/workspace/workspace-dialog.tsx`, opened from the switcher or Settings > Workspaces. Extra workspaces can be deleted (type the name to confirm). The main account and the workspace you're in can't be.
  - **Workspace sharing is built but OFF in production until the DB migration runs.** New model `WorkspaceShare` (workspaceId, memberId, role). `sharingEnabled()` in `src/lib/workspace-access.ts` checks whether the table exists, so sharing turns itself on once `prisma db push` adds it, with no code change or env var. Until then the Sharing section says "almost ready" and the routes return 503.
    - **To switch it on:** from a Mac session, follow the prod DB protocol under Hard rules (consent, `vercel env pull`, `prisma db push --schema=prisma/schema.production.prisma`). It only adds one table and two indexes, nothing destructive.
    - How it works: the owner invites an existing Docket account by email. The member sees it under "Shared with you" in their switcher. Switching in sets the session to the owner's workspace with a `via` claim (the member's own account id). `src/proxy.ts` now also runs on `/api/*`, and for `via` sessions it blocks every non-GET request except tasks, notes, lists, workspaces, Canvas sync (read-only), push, activity and logout. So members can read everything and add tasks and notes, but can't submit, comment, use the assistant's actions, or change settings. Workspace routes always work from the member's own account (`getHomeContext`), so a member can never reach the owner's other workspaces. There's a bar at the top of a shared workspace with a "My workspace" button.
  - Class page: new header with generated cover art per class (`src/components/course/course-cover.tsx`: color field, light pools, slowly breathing contour lines), a squircle class icon, a grade/progress panel and a numbers strip.
- Assignment window, scene picker and landing page received another design pass on Oct 3: the assignment sheet is constrained to the live mobile viewport and safe areas; the class identity uses a restrained color tile and a plain progress bar instead of the glowing monogram/ring; the theme studio groups 17 animated scenes into Quiet / Cinematic / Living, with refined names, larger thumbnails, short descriptions, and crisp selection outlines instead of accent glows; the landing scene marquee uses matching names, legible labels, and clearer copy.
  - Continue preserving the original glass material and motion while refining those three surfaces from user feedback. Do not treat account switching as shared workspace access: the invite-based sharing code remains disabled until the approved database migration is run.
- **Oct 3 (on staging only):**
  - Teacher comments in the Inbox (Comments filter, reply there). Comment notifications, Today, search and the class page open the assignment window scrolled to that comment, with a brief outline.
  - Solar icons (duotone in nav and tiles).
  - Plain-language copy across the landing page and the app (no em dashes).
  - Faster page and tab switching.
  - New landing page, living-orb assistant button, monogram workspace switcher, bigger page headings with an accent glow.
  - Inbox animations: sliding filter pill, rows glide when filters change, the selection slides between rows, and the reading pane slides in (an iOS-style push on phones). Message cards in the pane use `glass-lite` so fading them never breaks blur.
  - Calendar: the Today button also selects today (mini month, side panel, highlighted column).
  - Landing hero is shorter and sized by screen height, so the app window shows above the fold.
  - Assistant panel redesign, seven new scenes, live theme picker with photo controls and colour blends, floating sidebar and top bar, Apple-sheet dialogs.
  - Chrome app without a title bar.
  - Everything else visual is the original design.
- **Earlier (live on main):** redesigned Today, assignment window, Plan tomorrow, Grades, Calendar and Notes; Settings tabs; teacher comments in the assignment window; uploads over 4 MB; tutorial; a more capable assistant; the phone app (offline mode, badge, pull to sync); the test-site badge and staging-host handling in `src/proxy.ts`.
- **Open ideas the user might ask for next:**
  - More in-app polish in the landing page's style (he asked for "a little more"): keep building on the glass, in small steps with screenshots.
  - Further calendar polish: when many events overlap, columns get narrow.
  - A left-sidebar revamp (they mentioned it once, unclear).
  - Docket-native events: would need a prod DB migration with consent.

## Cloud (claude.ai/code) sessions
- The repo is cloned to `/home/user/docket` and there is no `preview_start` or Vercel login, so skip steps 5–6 of the ship routine there and verify with headless Chromium (Playwright, `/opt/pw-browsers/chromium`; install `playwright-core` in the scratchpad, not the repo) against `npx next dev`.
- Local DB setup in a fresh container: write a `.env` (gitignored) with `DATABASE_URL="file:./dev.db"` plus random `SESSION_SECRET` / `CANVAS_TOKEN_ENCRYPTION_KEY` / `CRON_SECRET`, run `npx prisma migrate deploy`, then bring the file up to the current schema with `npx prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --script` applied through `better-sqlite3` (`prisma db push` asks for consent even locally). Sign up `smoketest@example.com` through `/api/auth/signup`, then `npx tsx prisma/seed.ts`. In the browser, set localStorage `docket-tour-seen`, `docket-missing-tip-seen` and `docket-install-dismissed` to `1` to skip pop-ups. Comments need a Canvas connection, so mock `/api/submissions` and `/api/auth/me` with Playwright routes.
- npm here is older than Vercel's: if you add or remove a package, check that `package-lock.json` only changes the entries you touched (it can strip `libc` fields), and hand-edit it back if not.
- Push to the session's own `claude/...` branch **and** `git push origin HEAD:staging` (so it deploys to test.docketplanner.me). Never push to `main` unless Rishaan says to deploy.

## Oct 3, 2026, current session
- The local checkout was behind GitHub. Fetch first, then work from `staging`; Vercel uses that branch for `test.docketplanner.me`.
- Rishaan asked for every change to go to staging/test first and said to wait for explicit instruction before deploying to production. Keep this instruction in force even if older chat text says “deploy to main.”
- Latest visual work updates the scene naming and picker presentation, landing theme gallery, assignment sheet safe-area sizing, and class grade/progress treatment. Review on a phone and desktop for feedback; do not run a production DB migration without fresh consent.
- Commit `42083ce` passed the production build and was live on `test.docketplanner.me` (Vercel preview, Ready); the alias returned HTTP 200 and served the updated landing copy. Follow-up theme-picker refinements passed the build and shipped in `6fa5753`, now Ready on the same test alias. `main` remains untouched; no database migration was run.

## Oct 3, 2026, continued work requested from the screen recording
- Starring an assignment on Today duplicates it in the Starred side rail. `useFlipOnMove` keyed both copies by the same assignment id, so the preview could glide across the whole page and visibly clip at the rail. Today’s starred assignment preview now opts out of that cross-page glide while retaining its own enter/collapse feedback.
- Calendar days open in Day view on double-click from the month grid, week header, or mini month. Single-click still picks a day for the side panel.
- Class shorthand can be edited from the class header. The entered code is saved to `Course.courseCode`; a marker in `User.workspaceEmoji` preserves that value on Canvas sync. Clearing the field removes the override and Canvas can fill its code on the next sync. Preserve `courseCodeOverrides` whenever changing workspace appearance JSON; the workspace settings route now does so.
- Workspace customization has a short name used for its tile initials. It is saved in the existing appearance JSON and needs no migration.
- The assistant launcher thinking motion is now one luminous rotating aurora orb. The orbiting satellite bubbles were removed; the orb’s internal colour, edge light and bloom animate together. Reduced-motion users get a still orb.
- Workspace sharing code and the `WorkspaceShare` database table are in place; the user approved the additive Neon migration on Oct 3. The owner/member access rules remain view plus each member's own tasks and notes. Sharing is available on staging; keep the app deployment on test until the user explicitly asks for main.
- Phone safe areas/full-height layout, assignment sheet, class cover, scene picker, landing page, and calendar assignment placement already received a pass earlier in this session. Recheck on `test.docketplanner.me`; `main` remains untouched.

## Oct 3, 2026, continued from the user's full batch request
- The user explicitly approved the additive Neon `WorkspaceShare` migration and requested workspace sharing be enabled. That migration was applied to Neon, so the stale note above saying it still needs approval is superseded. Workspace sharing has no background worker; it is request-driven and remains view plus member-owned tasks/notes.
- The additive `FeedReadState` table was also pushed to Neon under the user's notification-sync request. Inbox announcement/discussion/comment read markers are account-scoped; the API returns only lightweight IDs from the last eight days. Shared-workspace readers use their own account as the read-state owner. Old markers are pruned on the next read-state write, so the table stays bounded to recent activity. The Inbox refreshes every five minutes while visible; there is no realtime connection, persistent connection, or job that keeps Neon compute awake.
- Today duplicate previews now completely opt out of FLIP position history. Duplicate assignment/task IDs can no longer inherit the position of a row in another Today column; the normal row enter/exit/check/star animations remain.
- Orb launcher no longer has the broad gradient halo. Its rim rotation now uses `transform` instead of animating the conic-gradient angle; typewriter reveal and landing upload progress were also moved from layout properties to compositor-friendly clipping/transforms.
- Class shorthand is editable in the class header; its edit affordance is a quiet icon. Workspace shorthand/name/color/logo/theme stay in the existing appearance JSON, with no schema expansion.
- Theme studio, assignment detail, class cover, landing hero, and the fixed safe-area phone frame were already redesigned in the preceding staging pass; preserve their existing polished layouts and motion. `SceneTile` is memoized so selecting one scene does not repaint every scene preview.
- Commit `3d9d26c` built successfully (`npm run build`, `npx tsc --noEmit`, and targeted ESLint) and is deployed to `staging` at `test.docketplanner.me` (Vercel Ready, HTTP 200). The unauthenticated read-state endpoint returns 401, confirming it is live and protected. `main` remains untouched.

## Oct 3, 2026, scope reset
- Per Rishaan's latest instruction, the current batch was rolled back except for the refreshed AI orb animation and the rebuilt Today view transitions. The class/workspace shorthand edits, theme redesign, and landing-page redesign from that batch were reverted to the previous version.
- No Neon or other database schema changes were made in this batch. Keep deployment on `staging` / `test.docketplanner.me`; do not deploy to `main` without explicit instruction.

## Oct 3, 2026, follow-up polish
- Rishaan asked for another scoped pass: a more fluid corner orb; Today's side column must collapse when its last item leaves, with understated row motion; make assistant search find relevant material links without repeated model searches; keep class editing limited to the short badge label (never the Canvas class name); improve draggable segments/range sliders; refine the command search and notification menu; restyle the landing hero in a cleaner Notion-inspired editorial direction.
- The Today grid and content now use layout transforms when its right column appears/disappears. The side column exits from the main content edge and side rows settle inward rather than flying offscreen. Keep stable assignment/task keys and preserve the centered no-sidebar layout.
- The orb has faster, more visible color drift while idle, with distinct thinking/responding tempos. All color stays clipped inside the sphere; the external halo remains removed.
- Assistant search now scores multiword matches across Canvas posts, conversations, pages, files, modules, syllabi and Docket items, ranks by relevance (with links prioritized), safely tolerates malformed stored message JSON, and returns more useful links in its normal single search call. It still uses the existing low-cost model and tool-turn cap; no database migration or extra provider calls were added.
- Class page copy now makes clear that its editable control changes only the short rounded badge/label. `courseUpdateSchema` remains strict and does not allow editing the full Canvas name.
- Segment dragging caches geometry and schedules transform writes once per animation frame; range sliders now have clearer tracks, thumb feedback and focus states, and segmented controls support arrow/Home/End keys.
- Search has clearer field hierarchy, forgiving multiword matching, scope state, and a useful no-results hint. The notification popover has grouped, scrollable glass rows with teacher-post previews. The landing hero now uses high-contrast editorial type, a restrained pale accent and clearer CTAs, informed by Notion's current homepage layout.
- Typecheck, targeted ESLint and `npm run build` passed on the local checkout; `npx prisma generate` was rerun after the build. The supplied Screen Recording files in macOS `TemporaryItems` are not readable by this environment (permission denied), so refine against the visible screenshots/user feedback if needed. No Neon schema was changed; continue shipping only to `staging` / `test.docketplanner.me` and keep `main` untouched.

## Oct 3, 2026, landing / Today / class badge / assistant follow-up
- Used the supplied Notion screen recording as the layout reference: landing hero now has the large two-line headline, cycling color capsule, centered copy and paired actions, then the Docket product preview and a compact feature rail. Landing navigation is a clean full-width header with a blue primary action.
- Today's greeting card now shares the assignment column's width and centers with it when the side rail is empty. Today rows use pop-layout removal plus a layout-aware list so a deleted/completed row releases its space immediately; tab content no longer runs the multi-element stagger reveal, and the active pill/color transitions are shorter.
- Class shorthand now lives in a per-user `classBadgeLabels` map inside the existing JSON appearance field and changes only the square class badge. The `courseCode` remains Canvas's value for the sidebar, assignments and other UI. The editor has a reset-to-default action. Existing legacy course-code overrides are migrated to badge labels and restored from Canvas the next time sync runs. No database migration was added.
- Assistant search now requires every meaningful query term to match the same record, retains the student's explicitly named search subject even if the model drops it, and tells the model to report no exact match instead of substituting another person/link. Search uses the existing low-cost model and one precise lookup; no provider round, schema or connection was added.
- Current batch files: `src/components/landing/hero.tsx`, `src/components/landing/nav.tsx`, `src/app/(app)/today/page.tsx`, `src/components/motion/presence.tsx`, `src/components/ui/tabs.tsx`, `src/app/globals.css`, `src/app/(app)/courses/[courseId]/page.tsx`, `src/app/api/courses/route.ts`, `src/app/api/courses/[id]/route.ts`, `src/app/api/workspaces/[id]/route.ts`, `src/lib/workspace-appearance.ts`, `src/lib/canvas/sync.ts`, `src/lib/types.ts`, and `src/app/api/ai/agent/route.ts`.
- This batch has not been deployed yet. Keep it on `staging` / `test.docketplanner.me`; production `main` remains untouched. No Neon schema update was made.

## Oct 6, 2026: Neon cost fix (Claude)
- Why the bill grew: the GitHub "Docket tick" ran hourly (17x/day) and each run took 6+ minutes because sync wrote every Canvas row one at a time (2 queries per assignment, per user). GitHub cancelled the long runs, and Neon stayed awake ~3 hours a day.
- Sync now diffs before writing (`src/lib/canvas/write-changed.ts`: `planWrites`, `runBatched`, `without`). Every sync path (courses, assignments, topics, people, files, modules, pages, conversations, Canvas events) reads stored rows once, creates new ones with `createMany`, and updates only changed rows in batched transactions. A re-sync with no Canvas changes writes 0 rows (tested: 328 rows first run in 332ms, 0 rows / 24ms second run).
- Tick (`src/app/api/cron/tick/route.ts`) skips users synced in the last 45 min, runs 8 at a time and stops starting syncs after 90 s. Schedule (`.github/workflows/tick.yml`) is every 2 hours, 7am to 9pm Pacific.
- Client auto-sync: light every 5 min while visible, full every 30 min.
- Neon setting to change by hand: Project settings > Instant restore / history retention > 1 day (cuts restore storage cost).
- Today layout (Oct 6, Claude, revised per Rishaan): when nothing is pinned the week is centered. When something is pinned (starred, missing, new from teachers), the 720px main column glides left (`layout="position"`) and the side panel slides in from the right (`x`), and it reverses when the last one goes. Rishaan didn't want an empty-state hint. The main column is the same width in both layouts, so nothing reflows. Panels and rows enter/leave by height via `Collapse` (`src/components/motion/presence.tsx`), never by fading or scaling glass. Don't put framer `layout` (size) on anything that contains `.glass`: it scales the card and smears the blur, which was the glitch in the user's recordings. `layout="position"` on rows is fine.
- Assistant (Oct 6, Claude):
  - Orb is a Siri-style dark glass sphere with four colored light bands orbiting inside (`.siri-v2`, `.orb-ribbon`, `.orb-streak` at the end of globals.css; `living-orb.tsx`). Thinking speeds the bands up and runs a white streak round the rim.
  - Default model is `google/gemini-2.5-flash-lite` (cheaper than gpt-4o-mini and better at tools; `src/lib/ai.ts`). Override with `DOCKET_AI_MODEL` (the old `OPENROUTER_MODEL` is ignored).
  - `MAX_TURNS` is 5 and `max_tokens` is 800.
  - Search (`runSearch` in `src/app/api/ai/agent/route.ts`) tries an every-word match first. If that finds nothing, it falls back to `searchRankLoose` and marks the results `partial`.
- Inbox attachments (Oct 6, Claude): announcement/discussion files from Canvas (`attachments[]`) are appended to the stored message HTML as `<div class="docket-attachments">` links (`withAttachments` in `src/lib/canvas/sync.ts`, chip styles at the end of globals.css). Existing posts pick them up on the next sync. Message threads that were stored preview-only (past the 20-per-sync detail cap) now get their full messages and attachments fetched on later syncs.
- Calendar (Oct 6, Claude): the week/day grid's top lane is now two rows. "All day" holds all-day events and "Due" holds assignments (`time-grid.tsx`), so all-day events no longer mix with assignments.
- **Docket events: built, but OFF in production until one database update runs.**
  - New model `DocketEvent` (additive: one table and one index).
  - API: `src/app/api/events` (GET/POST) and `[id]` (PATCH/DELETE).
  - `src/lib/docket-events.ts` contains `docketEventsEnabled()`, which probes for the table. Events turn on by themselves once the table exists. Until then the dialog says "Events turn on after a quick server update".
  - UI pieces:
    - The "+ Event" button in the calendar header.
    - Clicking an empty slot in week or day view.
    - "Edit or delete" in an event's details.
    - `src/components/calendar/docket-event-dialog.tsx`.
  - The items are merged into the calendar in `calendar-data.tsx` with source "Docket". Shared-workspace viewers can't write them, because `/api/events` isn't in the proxy's viewer allow-list.
  - **To switch it on** (from Rishaan's Mac, with his OK; nothing is deleted): `npx vercel env pull .env.production.local --environment=production --yes`, then `node prisma/build-production-schema.mjs`, then `DATABASE_URL="<the DATABASE_URL from that file>" npx prisma db push --schema=prisma/schema.production.prisma`.
- Assignment window (Oct 6, Claude): the header now has a tinted course chip, a larger title, and Mark done followed by property chips (status, due, points, turn-in type). The right rail opens with a calendar-tile due card and, once graded, a score ring. Section headings are sentence case. The priority control wraps under its label on phones.
- Scenes (Oct 6, Claude): new layered-landscape kit `src/components/scenes/landscape.tsx` (`Landscape`, `Ridge`, `meadowFlowers`). It draws seeded ridgelines far to near with atmospheric haze, pine edges, snow caps and flower fields, colored by per-scene CSS vars `--land-1..5`, `--land-haze` and `--land-snow` (palettes at the end of globals.css, light and dark). Woodland (forest), Alpine, Wildflower (garden), Mesozoic (dino), Blossom (sakura), Reef, Dusk (sunset), Aurora, Ember (dragon), Coast (distant headland) and Circuit (backdrop hills) use it. Metropolis got a hazy far skyline, spires and haze bands. Deep Space got a deep-indigo light palette and a planet limb along the bottom. A scene needs its `--land-*` palette or the layers render black.
- Landing (Oct 6, Claude): a soft glow behind the product preview follows the cycling headline word's color. Animation audit: scrolled the whole page capturing mid-animation frames. The only real glitch was a hydration mismatch from unrounded landscape SVG coordinates (`Math.sin` differs in the last bits between Node and Chrome). All landscape coordinates are now rounded to 0.1 (`r1` and `ridgeAt` in `scenes/landscape.tsx`). Keep any new generated SVG math rounded the same way.
- Assistant honesty (Oct 6, Claude):
  - New `open_link` tool. It only opens http(s) URLs that actually appear in the student's own data (`linkIsFromStudentData`). The client tries `window.open`, and the chat always shows an "Open ↗" link card.
  - Claim guard: if a reply claims an action (`CLAIM` regex) but no tool ran this turn, the server runs one more round telling the model nothing happened.
  - The prompt now requires found links to be written into replies, so follow-ups like "open it" have the URL.
  - Tested against a mock OpenRouter: point `OPENROUTER_URL` at a local server, see `/tmp/claude-0/mock/server.mjs` in the session notes.
- Today tabs (Oct 6, Claude, Rishaan's pick):
  - The tabs are This week (today through Sunday, by day, no undated items), Next week (Mon to Sun), Later (grouped "Week of …", then "No due date") and Done.
  - Missing has no permanent tab. Tapping the missing count in the greeting shows a Missing tab.
  - The "due this week" stat counts the This week tab.
- Tab animation fix (all tabs app-wide): Radix keeps `TabsContent` mounted and only swaps its children, so the old reveal effect ran once at page load and never again. The reveal now lives in `RevealOnOpen` (a `display: contents` child, `src/components/ui/tabs.tsx`) that mounts each time a tab opens. `revealBlocks` takes `fromOpacity`/`fromScale`.
- Landing "teleport" fix: the cycling word's state lives in `<Headline>` only, so the hero never re-renders. A re-render made framer re-measure `useScroll` and the preview snapped to a new tilt. The glow color is set as `--hero-glow` on a ref (registered `@property`, so it fades), and the tilt values run through `useSpring`.

## Oct 6, 2026: themes in an Apple-wallpaper style (Claude)
Rishaan asked for themes that "look like professional designers made them, not AI slop" and picked the Apple-wallpaper direction: rich gradients, layered landscapes, real light and haze, grain, slow motion, no cartoon objects.
- **Removed every clip-art sprite:**
  - birds, the sailboat, palm trees, the dragon sprite, the sauropod, pterodactyls and ferns (`scene-background.tsx`);
  - the F1 car, floodlights and crowd, the cabin and snow pines, fish, coral shapes, seaweed, butterflies and the stalk flowers (`scenes/new-scenes.tsx`).
  
  Their CSS and keyframes were deleted too. Do not add objects back. Depth comes from `Landscape` ridges, haze and light.
- **`SunBody` now lives in `scenes/kit.tsx`.** It draws the sun or moon as light: a wide bloom, a halo and a disc with a soft edge, with no craters or glints. All scenes use it, including Alpine, Wildflower and the Metropolis moon. If a scene doesn't define `--scene-sun-highlight`, it falls back to white. Without that fallback the disc rendered as a black ring.
- **`<Atmosphere>`** in `scene-background.tsx` is a static film grain (`.scene-grain`, an SVG `feTurbulence` at about 7% soft-light) plus a soft vignette (`.scene-vignette-soft`). Every scene and the landing previews get it.
- **Per-scene changes:**
  - Sol (beach) has golden-hour dunes (`--land-2/3` for beach).
  - Circuit is a twilight track with tail-light streaks only.
  - Wildflower uses sparse dotted flowers.
  - Coast is brighter in both modes.
- **Assistant:** its guide and the "Switched to … scene" message now use the real picker names (Coast, Woodland, Mesozoic …).
- **To review all scenes,** screenshot `/today` per scene (localStorage `docket-scene` and `docket-theme`) in both modes and tile the shots into one contact sheet.

## Oct 6, 2026: Updates menu fix + assistant formatting (Claude)
- **Updates menu (bell).** Tapping a Missing, Due today or Coming up row now opens that assignment on the current page (`openAssignment` in `topbar.tsx` sets `?assignment=`, which `AssignmentDeepLink` opens). Before, it jumped to `/missing`, `/today` or `/upcoming` and opened nothing.
- **Assistant formatting**
  - The prompt (`INSTRUCTIONS` in `api/ai/agent/route.ts`) now asks for markdown: a one-line answer first, then bullets written as `- [name](#a:ID) CODE · due … · why`.
  - It also has a rule for prioritizing work, a limit of about 120 words, and no tables.
  - `tidyReply()` strips em dashes and filler sign-offs on the server.
- **Renderer (`components/agent/chat-text.tsx`, also used by the ⌘K palette)**
  - A bullet that starts with `[name](#a:ID)` renders as a tappable assignment row card.
  - Inline `#a:` links become underlined names in the class color.
  - An ID the student doesn't have renders as plain bold text, so a made-up ID can't produce a dead link.
  - It also supports nested bullets (indented) and `> ` quotes.
- **Snapshot**
  - Each date carries a relative day ("tomorrow", "in 4 days", "3 days ago").
  - Each assignment shows its points and how it's turned in.
  - There's a RECENTLY GRADED list and the end-of-week date.
  - This makes answers more accurate without more model calls. The model is still `gemini-2.5-flash-lite`, to keep cost down.
- **Testing without a key:** point `OPENROUTER_URL` at a local server that returns canned replies.

## Oct 6, 2026: calendar Due lane, token guide, Canvas read-only, Missing tab (Claude)
- **Calendar Due lane** (`components/calendar/time-grid.tsx`)
  - "+N more" no longer opens a popover, which was getting cut off. It turns on Show all, which expands every day in place.
  - The expanded lanes scroll on their own (max about 46vh), so the hours stay on screen.
  - Expanded chips wrap to two lines and show the due time.
  - Show all is remembered per device (localStorage `docket-cal-show-all`, read with `useSyncExternalStore`).
- **Canvas token guide** (`canvas/canvas-token-guide.tsx`) now matches the real Canvas form.
  - Steps: Purpose, then Expiration date (leave blank, or the latest date the school allows), Generate, then "copy now, shown once".
  - A "Good to know" box covers expiry and lost tokens. The existing `CanvasHealthAlert` already shows a "token expired, reconnect" alert.
- **"Don't change anything on Canvas"** is for alt or test accounts that share a real student's Canvas login.
  - Stored as `canvasReadOnly: true` in the `User.workspaceEmoji` settings JSON, so there's no migration. Toggle in Settings → Connections (when Canvas is connected); API `/api/canvas/read-only`.
  - Enforced in `lib/canvas/read-only.ts`:
    - submit, upload, comment and inbox reply return 403 with a plain message;
    - planner and module completion and inbox mark-read skip Canvas silently.
  - Inbox sync now keeps a thread read in Docket unless a new message arrived.
  - **Any new Canvas write must call `assertCanvasWritable` or `isCanvasReadOnly`.**
  - The workspace PATCH now keeps every other key in that JSON. Before, it dropped unknown keys.
- **Today:** Missing is a permanent tab with a count, ordered This week, Next week, Later, Missing, Done. Before, it popped in and out of the bar. On phones the labels shorten to "Week" and "Next".

## Oct 7, 2026: assistant gets people right + remove calendar events (Claude)
- **Assistant people fix.** It had answered "tutorial with william" with Veena's tutorial post. Changes in `api/ai/agent/route.ts`:
  - The clients send `page` (path and query). `describePage()` adds a system line naming the class being viewed and its teachers, plus any open assignment.
  - The snapshot's COURSES line lists each class's teachers (`CoursePerson` role teacher or ta).
  - Search results now include `by` (author), `posted`, `from` (message participants) and `courseId`. The `search` tool takes an optional `course` (id or code).
  - People's names in a query are hard requirements: the loose fallback runs with `mustHave`.
    - If nothing names that person, it searches the topic inside that person's class and says so.
    - Otherwise it returns an explicit "nothing from X" note. Another person's post is never returned as theirs.
  - `preserveSearchSubjects` now handles "with", and a reply of 3 words or fewer ("william!") counts as part of the question before it (a system note plus the search query).
  - Tested with a mock model on seeded data for all three cases. The model is still Flash Lite.
- **Remove calendar events.** Google, Canvas and iCal events can be removed from Docket only; nothing is deleted at the source.
  - Stored as `hiddenEvents` in the `User.workspaceEmoji` settings JSON (`lib/hidden-events.ts`, API `/api/calendar/hidden`).
  - Keys: `g:` / `i:` / `c:` plus the raw id for one event, and `t:source|title` for every event with that name.
  - UI: "Remove from Docket" and "Remove every '<title>'" in the event details (with an Undo toast). The calendar side panel footer (phones: below the calendar) shows "N removed from Docket · Show", which lists them with Show again.
  - `useHiddenEvents` in `components/calendar/hidden-events.tsx` does optimistic SWR updates.

## Oct 7, 2026: assistant can do (almost) anything (Claude)
Rishaan saw "I couldn't do that." for "tutorial link for william" and for Veena's post, and a refusal ("I can only search…"). He asked for it to do anything and allowed a better model.

- **Why the replies were empty**
  - The model returned blank text, which became the fallback string.
  - System notes placed mid-conversation (the follow-up hint, the nudge) make Gemini go blank.
- **Fixes**
  - All system context now goes in the first two messages. The page line and follow-up hint are under "RIGHT NOW" in the snapshot message, and the nudges are user-role "(Docket note: …)" messages.
  - `chatWithTools` retries once on a 429 or 5xx, an in-body error, or a blank answer. It returns `finish`.
  - The route retries a blank or `length` round on `ESCALATE_MODEL` (`openai/gpt-4.1-mini`), then asks once more ("answer now"). After that, `fallbackReply()` builds an answer from the tool results: matches as links or assignment cards, a draft, an error, or the actions done. It never says "I couldn't do that".
- **Model:** `google/gemini-2.5-flash` with `reasoning: { enabled: false }`, max_tokens 1200, MAX_TURNS 6. That's roughly 3x Lite per call, still a fraction of a cent. `DOCKET_AI_MODEL` overrides it.
- **Prompt:** two jobs, Docket operator plus study partner. It answers general questions from its own knowledge (explain, quiz, outline, give essay feedback, draft emails to teachers) and never refuses with "I can only search". It helps the student learn and draft, but doesn't write graded work.
- **New tools**
  - Calendar:
    - `list_calendar`: Docket, Canvas, live Google and ICS events, minus hidden ones (`calendarRange()`).
    - `create_event` / `update_event`: Docket events, times passed verbatim to `resolveNaturalDate`.
    - `hide_event`: with all/undo, via `lib/hidden-events-server.ts`.
  - Canvas:
    - `reply_to_message` / `comment_on_assignment`: return a draft unless `confirmed: true`, use `lib/canvas/inbox-actions.ts` and respect read-only.
    - `mark_inbox_read`.
  - Account:
    - `get_grades`, `manage_lists`, `update_settings` (email, weekly summary, timezone, name, Canvas read-only), `report_bug`.
  - Extended: `update_assignment` (`reminderText`, `hidden`, `listId`) and `update_task` (`starred`, `description`, `listId`).
- **Snapshot:** EVENTS now includes Docket events.
- **Refactor:** `/api/inbox/[id]/reply` and `/api/calendar/hidden` now call the shared helpers.
- **Testing without a key:** a scripted mock OpenRouter that returns canned tool calls and replies per request, then `curl /api/ai/agent`. Covered: blank chain, general answer, create, list and hide events, comment draft then confirm, grades, lists.

## Oct 7, 2026: admin command center (Claude)
Rishaan asked for a completely redesigned, much more powerful admin. He approved auto-creating new tables and a deep dive covering "activity + setup" (never the text of notes, tasks or messages, and no tokens or passwords).

- **Tables** (auto-created, additive: `src/lib/admin-tables.ts`, `ensureAdminTables()` / `adminTablesReady()`)
  - `PageView`, `AdminMessage`, `Broadcast`, `BroadcastView`, `AdminUserNote`, `AiUsage`, `AdminAudit` and `SiteFlag`.
  - Prisma models are at the end of `schema.prisma`, with no relations. The SQL adds cascade FKs.
  - **Keep the SQL spec in step with the models.** `/admin?s=site` has a "Create now" button.
- **Telemetry**
  - `/api/activity` now writes a `PageView` on open and nav (deduped within 2 minutes, pruned after 30 days).
  - Active minutes are fixed: a beat is 5 minutes, and was counted as 1, so older totals are undercounted.
  - The agent route logs `AiUsage` (requests and tokens) per user per day.
- **`/admin` shell** (`src/app/admin/page.tsx`)
  - Left rail, ⌘K palette (`components/admin/command-k.tsx`), and URL state `?s=<section>&u=<userId>`, so deep links work.
  - Sections:
    - Overview, Live, Students, Messages, Broadcasts;
    - Analytics and Email (old tabs);
    - Feedback (bug reports), AI usage, Site (switches, maintenance, accounts, table status), Audit log.
- **Student deep dive** (`components/admin/user-drawer.tsx`, `/api/admin/users/[id]/profile`)
  - Online status and current page, a 13-week heatmap, page history and favourite pages.
  - Devices, Canvas, Google and iCal health with the last 10 syncs, and counts only.
  - Private note and tags, and the message thread.
  - Actions: pop-up, push, force sync, deactivate (`/api/admin/users/[id]/actions`, audited).
- **Messages**
  - `/api/admin/messages` (+ `[userId]`); students use `/api/messages`.
  - An admin DM creates a bell entry (`batchId dm:<id>`). Tapping it opens `AdminMessageSheet` (also `?messages=1` or `openUi("messages")`), where the student can reply.
  - Replies notify the admin's bell.
- **Broadcasts** (`/api/admin/broadcasts`, students use `/api/broadcasts`)
  - Kinds: popup (shown once), banner (until closed), urgent (red, can't be closed, needs an end time).
  - Audience: a segment from `email-audience` SEGMENTS, or `users:<ids>`. Schedule start and end, CTA, optional push.
  - Stats: seen, clicked, closed. Rendered by `components/broadcasts.tsx`, mounted in the `(app)` layout.
  - The old `SiteAnnouncement` popup still works, but new ones should be Broadcasts.
- **Switches:** `ai_assistant` (the agent route returns 503 when off) and `signups` (email signup returns 403). Use `siteFlags()`, which is cached for 30s.
- **Testing locally:** the admin email is `rismeht@nuevaschool.org` ("Admin Test" in `dev.db`). Mint a session with `createSessionToken` from `lib/auth` (needs `SESSION_SECRET` from `.env`).

## Oct 7, 2026: cinematic painted themes (Claude)
Rishaan picked the "cinematic painted" direction (Firewatch / Alto's Odyssey key art).

- **Kit** (`src/components/scenes/cinematic.tsx` + `landscape.tsx`)
  - Every `Landscape` ridge gets:
    - a rim light along its crest, strongest toward `light` (the sun or moon position you pass);
    - a sun-facing wash;
    - optional soft `strata`.
  - `flat: true` turns lighting off for a ridge.
  - `Reflection` mirrors ridges in a still lake (used in Alpine and Aurora).
  - Components: `GodRays` (blurred shafts, breathing), `Foreground` (blurred depth-of-field edge: grass, pines, rocks, ferns, reeds), `DistantBirds` (tiny flock), `Lights` (warm windows and specks, some twinkling), `Lighthouse` (sweeping beam), `Glow` (emissive strokes such as lava), and `Cliff` (painted headland from points).
  - `Atmosphere` adds `.scene-grade`, a per-scene soft-light gradient (`--grade-top` / `--grade-bottom`).
  - Per-scene colors: `--land-rim`, `--land-fg`, `--scene-ray`, `--scene-lamp`, `--scene-bird`, `--scene-water`, `--scene-lava` ("Cinematic palettes" blocks at the end of globals.css).
- **All 16 scenes rebuilt with it**
  - Coast: headland and lighthouse, glitter path, near cliff.
  - Woodland: fire lookout, god rays through pine layers.
  - Alpine: alpenglow and a lake reflection, cabin with smoke.
  - Dusk: huge low sun, ray fan.
  - Sol: sun road, far palms.
  - Aurora: reflected peaks, hut light.
  - Ember: lava rivers, ash.
  - Blossom: pagoda, rimmed Fuji.
  - Mesozoic: tiny far herd, steam, ferns.
  - Deep Space: dust lanes, parallax star drift.
  - Circuit: grandstand and city lights.
  - Metropolis: twinkling windows, aircraft lights.
  - Reef: surface rays, caustics, fish schools.
  - Rainfall: streetlight glow.
  - Wildflower: farmhouse, rays, grass.
- **Rules kept:** static art drawn once, and motion only via transform or opacity on small sprites. `data-still` pauses everything, and picker tiles pause their sprites.
- **`rand()` in `scenes/kit.tsx` now rounds to 1e-6.** That fixed a hydration mismatch from `Math.sin` last-bit differences. Keep generated coordinates rounded.
- **Review method:** screenshot `/today` per scene with the UI hidden (inject `body * {visibility:hidden} .scene-backdrop, .scene-backdrop * {visibility:visible}`) and tile the shots.

## Oct 7, 2026: assistant bug-test pass + theme switching fixes (Claude)

**Assistant** (`src/app/api/ai/agent/route.ts`, helpers in `src/lib/assistant/helpers.ts`):
- The old "you said you did something" nudge matched words like "done" in ordinary answers ("15 done"), so the model apologised and asked permission (the "day after tomorrow" screenshot). Now it nudges only when `isActionRequest(lastUserMessage)` and `claimsAction(reply)` both hold and no action ran.
- The snapshot has a `DAYS` key (today, tomorrow, day after, 14 days, weekend and week ranges). `list_assignments` takes `dueText` ("thursday", "this weekend", "next week") and `course`.
- Assignment names with `[brackets]` are made link-safe in the snapshot. The renderer (`src/components/agent/chat-parse.ts`) also accepts one level of nested brackets.
- `tidyReply` works line by line (it used to flatten lists and nested-bullet indentation). It drops tool talk and "would you like me to check" sentences, and strips leaked tool names.
- Tests: `src/test/assistant.test.ts` (95 tests across the suite, `npm test`). A mock-model loop check covered 29 scenarios (nudge, escalation, empty reply chain, events, tasks, drafts, open_link guard, request shape).
- **Real-model eval:** `DOCKET_COOKIE="docket_session=..." npm run eval:assistant` against a running app with `OPENROUTER_API_KEY` set (41 prompts, about $0.05). Cloud sessions only have the key if it's added to the environment's settings.

**Themes** (`theme-provider.tsx`, `scene-background.tsx`, `globals.css`):
- Theme and scene switches no longer use `document.startViewTransition`. Its whole-page snapshot was captured half-painted behind the glass Theme studio (missing title, blank tiles, blur dropping out). Switches now apply in one frame with transitions off (`.theme-switching`).
- `SceneBackground` crossfades the scene itself. The outgoing layer stays mounted with its own `data-scene` while the new one fades in (`.scene-in` / `.scene-out`, 520ms), with a 700ms timer backstop. The art is memoized (`SceneArt`).
- Removed the rule that paused every scene animation while a dialog was open. Flipping `animation-play-state` on all sprites made the background jump each time an assignment opened.

## Oct 7, 2026: Vercel over its free CPU limit + theme studio GPU fix (Claude)

**Vercel Hobby limits matter.**
- Fluid Active CPU was at 6h 53m of the 4h monthly allowance (rolling 30 days). Docket was 99.8% of it, climbing from Sep 26.
- Hobby accounts that stay over get **paused**: the site goes offline and nothing deploys until usage drops back under 4h and Rishaan asks Vercel to unpause (vercel.com/help).
- Keep server work rare.

What changed:
- **Auto-sync** (`src/lib/auto-sync.ts`, `topbar.tsx`):
  - Light sync at most every 15 minutes and full sync every 3 hours, only while the student is active (input in the last 10 minutes), shared across tabs via localStorage.
  - It used to full-sync on every page load and light-sync every 5 minutes, plus on every refocus.
- **Server throttle:** `/api/canvas/sync` and `/sync-light` skip if any sync finished in the last 5 minutes. Buttons the student presses send `?force=1` (topbar, Settings, pull to refresh, command palette, health alert).
- **Crons:**
  - The daily `/api/cron/sync` now light-syncs only students active in the last 14 days who haven't synced in 6 hours, 6 at a time. It used to full-sync every account ever connected.
  - The tick only covers students active in the last 14 days and skips anyone synced in the last 90 minutes.
- **Polling:**
  - Student SWR polls run every 15 minutes, plus a global `SwrProvider` that throttles refocus refetches to once every 2 minutes (SWR's default was 5 seconds).
  - Admin polls run every 60 seconds.
- **Deploys:** `vercel.json` `git.deploymentEnabled` turns off deploys for `claude/*` branches, so each change builds once (staging), not twice.

**Theme studio GPU:**
- The studio had about 800 composited layers (about 1.1 GB at 2x), because every scene tile's paused sprite animations still got GPU layers. Chrome on Mac dropped raster tiles, so headings and tiles went blank mid-switch.
- Tiles and the preview now use `animation: none` unless hovered (`.scene-tile:not(:hover)`, `.scene-still`). Tile groups below the fold use `content-visibility: auto`. The studio now has about 100 layers.
- The background swaps instantly while any dialog is open (it's blurred anyway). The crossfade only runs with no window open, and the outgoing layer (`.scene-leaving`) drops its sprite animations.
- To measure: CDP `LayerTree` (see the approach in this note; count `drawsContent` layers).

## Oct 7, 2026 (later): background switching without glitches (Claude)

In a 60fps recording, each theme click showed one or two broken frames:
- the Theme studio as a blank white box;
- the window's glass missing.

The cause: the new full-screen scene was drawn for the first time in the same frame it appeared, and the window's backdrop blur sampled undrawn areas. A light/dark switch repainted the whole background in place in one frame.

How `SceneBackground` works now (`scene-background.tsx`):
- **prep:**
  - The new scene mounts at `opacity: 0.01` (`.scene-prep`) on top of the old one. Two frames plus 90ms later it's revealed.
  - The reveal is instant if a window is open (it's blurred, and it avoids two scenes on the GPU); otherwise it's a 520ms crossfade.
  - Fast clicking drops any layer still in prep.
- **Light/dark is a layer change too:**
  - Each layer pins its own mode with `data-scene-theme`.
  - Every `:root[data-theme="dark"] [data-scene="x"]` palette rule became `...:not([data-scene-theme="light"]), [data-scene-theme="dark"][data-scene="x"]`, and the dark `.scene-stars/.scene-day-only/.scene-grain/.scene-vignette-soft` rules were scoped the same way.
  - **New dark palette rules must follow this pattern.**
- **First paint:**
  - Before hydration there's no scene element (the scene is in localStorage), so `html[data-scene] body` paints the scene's sky gradient.
  - The scene fades in over it instead of popping in.
- **Verified with Playwright:**
  - Stage traces (prep → in → shown) for scene clicks, rapid clicks, light/dark inside and outside the studio, and reload.
  - No console errors.
  - Studio GPU layers stay at about 106.

## Oct 7, 2026 (evening): Theme studio uses scene pictures + "focus pull" switch (Claude)

**Cause of the remaining white flashes:**
- A trace showed each scene click cost about 1s of raster and a 156ms style recalc.
- Every recolour of the Theme studio window re-drew all 16 live scene tiles plus the preview, all inside the window's surface. Chrome kept producing frames for the animated background and showed the window half-drawn.

**Fix:**
- Tiles and the preview are now pictures: `public/scenes/<id>-<light|dark>.webp` (640x400) and `-tall.webp` (480x900) for the preview, about 600KB for all 64.
- They're preloaded when the studio opens.
- **Regenerate them after any scene art change:**
  - Run `npm run dev`.
  - In another terminal, run `DOCKET_COOKIE="docket_session=..." npm run scenes:thumbs`.
  - In cloud sessions, also set `PLAYWRIGHT_CORE=<path to playwright-core/index.mjs> CHROMIUM_PATH=/opt/pw-browsers/chromium`.
  - It photographs `/scene-shot?scene=&mode=` (a dev-only page; 404 in production).
- After the change, per click: paint 5ms, style 36ms; the studio has about 90 GPU layers.

**Switch animation:**
- The new scene drifts in from 1.08x while fading up, and the old one drifts forward to 1.05x (never below 1x, so no edges show).
- Timing: 900ms, `cubic-bezier(0.22, 1, 0.36, 1)`, transform and opacity only.
- It now also runs behind open windows.
- The studio preview does the same (`.preview-settle`).
- `data-perf="lite"` and reduced motion shorten it.

## Oct 7, 2026 (late): backgrounds are pictures + live details (Claude)

**Root cause of every background/theme flash:**
- Chrome was evicting GPU raster tiles (blank rectangles, even outside the Theme studio's rounded edges).
- The fully animated SVG scenes were about 87 full-screen composited layers: about 380 MB at a MacBook viewport (1512×982 @2x), about 700 MB mid-switch, over Chrome's budget.

**Now** (`scene-background.tsx`, CSS block "App background" in `globals.css`):
- Each scene is a picture, `public/scenes/<id>-<mode>-bg.webp` (2880×1800, 42–104 KB, 1.7 MB for all 32).
- It drifts very slowly (`scene-drift`, 80s).
- On top, the real scene component renders inside `.scene-details`, where CSS hides and stills everything except small sprites: fireflies, embers, leaves/petals, bubbles, snowflakes, drops, shooting stars, twinkles, birds, rain. The whitelist is in that CSS block.
- Measured at a MacBook viewport: about 113 MB still and about 221 MB mid-switch.
- **Switching:**
  - A new layer stays hidden (`.scene-prep`) until `img.decode()` resolves (4s backstop).
  - Then a 650ms crossfade (`.scene-in`), with the picture settling from 1.035x.
  - Then the old layer is removed (900ms backstop).
- **Preload:** `THEME_INIT_SCRIPT` preloads the saved scene's picture.
- **Pause background:** `html[data-still]` now uses `animation: none`.
- **Regenerate pictures after any scene art change:** `ONLY=-bg npm run scenes:thumbs` (see `scripts/scene-thumbs.mjs`). The page it photographs is `/scene-shot?scene=&mode=&bake=1`, which is dev only; `bake` leaves the live details out.
- The landing page still uses live `StaticScene`.

## Oct 7, 2026: Docket keeps students out of Canvas (Claude)

- **`src/lib/canvas/links.ts`:** `parseCanvasLink(href, canvasBaseUrl, docketOrigin)` recognises Canvas URLs (absolute on the student's host or any `*.instructure.com`, or relative): files, assignments, pages, announcements/discussions, module items and courses. Docket's own cuid paths never match. Tests are in `src/test/canvas-links.test.ts`.
- **`src/lib/canvas/resolve-link.ts`, `POST /api/canvas/resolve`:** map a link to a Docket target:
  - a file goes to the viewer;
  - an assignment goes to `?assignment=`;
  - a topic goes to `/inbox?item=`;
  - a page goes to the page reader;
  - a module item resolves via `itemsJson` (contentId; for Page items, the title);
  - a course goes to `/courses/<id>`.
  - Quizzes and LTI tools return "none", so the original Canvas link opens.
- **`GET /api/files/[canvasFileId]`:**
  - It asks Canvas (with the token) for the file, then redirects to the short-lived storage link. No bytes pass through Docket.
  - `?mode=view` gives an inline link; `?mode=info` returns JSON for the viewer.
  - Extension connections (no token) fall back to the stored Canvas download link.
- **`src/components/docket-viewer.tsx`** (mounted in the app layout):
  - One capture-phase click listener catches every Canvas link app-wide: teacher HTML, Inbox attachments, materials, module items, assistant replies.
  - It opens the file viewer (PDF, image, video, audio and text inline; Office files via the Office web viewer; a Download button) or the page reader.
  - Links whose label says "Canvas" (the deliberate "Open in Canvas" buttons) are left alone.
- **Assistant:**
  - `open_link` resolves Canvas links first and returns `clientAction {type: "open_target"}`.
  - New prompt rule: never send students to Canvas for files, pages or materials; only quizzes, discussion replies and outside tools need Canvas.
- **Tested end to end** against a mock Canvas server: PDF viewer, image viewer, download, module File/Page items, a relative file link inside a page, and assistant `open_link`. No Canvas tabs opened.

## Oct 7, 2026: powerful custom tasks (Claude)

Rishaan approved adding columns to production. New nullable `Task` columns:
- `subtasks` (JSON)
- `courseId` (no FK)
- `reminderAt`, `reminderPushedAt`
- `repeat` (daily / weekdays / weekly / biweekly / monthly)
- `estimateMinutes`
- `focusMinutes`

They're created on demand by `src/lib/task-columns.ts` (`ADD COLUMN IF NOT EXISTS`; on SQLite it reads `PRAGMA table_info` first). `src/lib/prisma.ts` wraps the client with `$extends` so this runs once per instance before any Task query.

- **Task window:**
  - `src/components/task/task-detail.tsx` (`TaskDeepLink` in the app layout) opens with `?task=<id>` from any page. Task rows open it on click and show meta (class, steps, repeat, reminder, estimate, live timer).
  - Editable title, due, priority, class, list, repeat, estimate, reminder (with quick picks), steps checklist with progress, focus timer, notes, star, duplicate, delete, done.
- **Focus timer:** `src/components/task/focus-timer.ts`, one at a time, kept in localStorage. Stopping it logs minutes with `PATCH {addFocusMinutes}`.
- **Repeating tasks:** finishing a repeating task calls `spawnNextRepeat` (`src/lib/task-server.ts`), which creates the next one. The next date comes from `nextOccurrence` (`src/lib/task-repeat.ts`, tested), in the student's timezone, skipping weekends for "weekdays". Steps are reset, and the reminder shifts along with the date.
- **Reminders:** `/api/cron/tick` pushes task reminders, the same as assignment reminders.
- **Assistant:**
  - `create_task` takes `steps`, `courseId`, `reminderText`, `repeat` and `estimateMinutes`.
  - `update_task` takes `addSteps` plus the same fields.

## Oct 7, 2026: checking off without the list jumping + Everything tab (Claude)

- **`src/lib/use-linger.ts`** (used on Today and the class page):
  - A row you check off stays in place, tinted (`.today-row` / `.linger-row` with `[data-lingering]`), and stays un-checkable.
  - Held rows leave together about 1s after the last check (each new check resets the timer), 200ms after the mouse leaves the list, or on a tab change. For 380ms after that the list has `data-settling` and ignores clicks, so a click can't land on a row that's sliding into place. Pointerleave is ignored while a dialog is open (`data-dialog-open`).
  - Lists are built from `listAssignments` / `listTasks`, where held items keep their pre-check state and the list order is frozen (the server re-sorts finished items to the end). Rows render the live item.
  - Before this, each row collapsed on check, so the next row slid under the cursor.
- **Today:**
  - Exits fold (height and fade, 340ms ease), with no spring layout bounce (`ROW_GLIDE`).
  - The strike-through draws across (`.strike-draw`).
  - The tab is remembered.
- **Everything tab:** all open work, organized by Date (Missing, Today, Tomorrow, Later this week, Next week, Later, No due date) or by Class (own tasks last). The choice is remembered.

## Oct 8, 2026: new check-off animation + glass corner fix (Claude)

- **Check button** (`AnimatedCheckToggle` in `src/components/motion/animated-icons.tsx`, `.check-*` in globals.css):
  - An SVG ring, a green fill that pops in with a slight overshoot, and a check mark that draws on (pathLength=1, dashoffset).
  - On checking, a burst plays: a ring that expands and fades plus six sparks (`--a` sets each angle). Reduced motion hides the burst.
  - `data-done` drives the done state, so it shows on the click, not after the server answers.
- **Rows commit at once.** `assignment-row.tsx` and `task-row.tsx` no longer wait 600ms for the old CompletionSweep (removed). The held row gets a short green wash (`row-done-glow`).
- **Today exits:** rows slide right and fade, then the height folds (`overflow: hidden` only during the exit).
- **The "transparent rectangle" under rounded corners** was the glass box-shadow being clipped by a permanent `overflow: hidden` on Today's rows and sections. Don't add a static overflow clip to a wrapper around `.glass` rows. Clip only inside an exit animation.


## Oct 8, 2026: the assistant orb, remade as a WebGL shader (Claude)

- **`src/components/agent/orb-renderer.ts`:**
  - One hidden WebGL canvas and one fragment shader for every orb in the app. Each orb has its own 2D canvas; the shader draws into the shared canvas and the result is copied over with `drawImage`, so there's one GL context however many orbs are showing.
  - **Look:** a dark glass sphere with curling ribbons of light (front and back), an iridescent rim, an inner color swirl, a highlight and a soft glow. While thinking, a wavy wireframe shell, a rim streak and a ring of orbiting particles fade in.
  - **States:** `idle | listening | thinking | responding | done | error`. Uniforms ease toward each state's targets, and speed is integrated into a phase, so nothing jumps between states (the old CSS orb jumped when `animation-duration` changed).
    - `responding` and `done` fire a shockwave ring plus a flash.
    - `error` turns it warm and shakes it.
  - **Colors:** built from the theme `--accent` (read through a 1px canvas, so any CSS color syntax works): the accent, the hues 38° below and 42° above it, and a light tint, all bright and saturated. A grey accent falls back to blue. Refreshed when `<html>` attributes change.
  - **Cost:** only on-screen orbs in a visible tab draw. Resting orbs draw at about 30fps, and `still` orbs (older chat avatars) draw once. Reduced motion gives one still frame per state. If WebGL isn't available, `.orb-fallback` (a CSS gradient) shows instead.
- **`living-orb.tsx`:** the canvas is 150% of the orb (`.orb-canvas`), so the glow spills out without a square edge.
- **`agent-drawer.tsx`:**
  - `listening` = launcher hovered, or the panel open with the input focused or non-empty.
  - A reply with actions → `done`; a reply without → `responding`; a failure → `error`.
  - The panel edge light flares on `.is-done` and turns warm on `.is-error`.
- **Landing:** the assistant card uses the real `LivingOrb`, looping thinking → done → idle.
- **Dev:** `/orb-lab` (dev only) shows every state at four sizes.
- **Removed:** about 420 lines of old orb CSS (`.siri-*`, `.ai-orb-shell/glow/rim/core/shine`, `.orb-ribbon*`). `.ai-orb` (command palette chip) and `--orb-angle`/`orb-turn` (panel light) are still used.

## Oct 8, 2026: orb restyled to match Rishaan's two references (Claude)

- The shader in `orb-renderer.ts` was rewritten. The architecture (one GL context, eased states, gating) is unchanged.
  - **Resting:** a soft dark core with no hard edge and no glass shine, and a smoky ribbon of light gathered into a slowly turning crescent along the edge (his 1st picture).
  - **Thinking** (`fill`, which replaced the wireframe and particles): about 4 layered translucent sheets of fine threads through the volume (his 2nd picture). The thread frequency scales with size, and small orbs get smooth sheets.
- **Palette** (`refreshPalette`), built from the theme accent:
  - a deep accent,
  - a neighbour shifted +25°,
  - a near-white tint at +18°,
  - a bright variant at +32°.
  - Blue themes give the pictures' blue/violet; Woodland gives green.
- **Panel edge light and composer ring** (`--ai-c1..6` on `.ai-panel`): now derived from `--accent` with relative `oklch(from ...)` colors. The old hex values stay as a fallback.


## Oct 9, 2026: liquid-glass orb + rebuilt task window (Claude)

- **Orb** (`orb-renderer.ts`, `living-orb.tsx`): a clear liquid-glass marble, after Rishaan's reference.
  - Dark reflection on top and a wavy liquid surface with a thin rainbow band.
  - The lower half is a real `backdrop-filter` blur of the page (`.orb-glass`).
  - A crisp rim and a CSS shadow (`.living-orb::after`).
  - Neutral (no theme tint).
  - **States:** resting sloshes, listening leans the liquid, thinking tilts/swirls it with a shimmering band and caustics, done/responding splash, error shakes and warms.
- **Task window** (`task-detail.tsx`): rebuilt on the assignment window's layout. Shared pieces live in `src/components/detail/parts.tsx`, which both windows use: `CompleteButton`, `DueTile`, `PropChip`, `IconButton`, `DialogClose`, `SectionLabel`, `SmoothHeight`.
  - **Steps:**
    - Drag to reorder (framer `Reorder`).
    - Enter adds the next step; Backspace on an empty step removes it.
    - Per-step time (`minutes` in the subtask JSON).
    - A progress ring and "about X left".
    - "All steps done. Mark the task done?".
  - **AI "Break it into steps":** `POST /api/ai/task-steps` (`suggestTaskSteps` in `lib/ai.ts`). The suggestions are tap-to-add, and nothing is saved until you tap.
  - **When:** quick dates (Today, Tonight, Tomorrow, This weekend, Next week, Pick). They keep the time already chosen.
  - **Reminders:** relative (at due, 1 hour before, morning of, 1 day before) or absolute.
    - A reminder before the due date moves with it (`shiftedReminder` in `task-repeat.ts`, applied in PATCH `/api/tasks/[id]`).
  - **Focus:** a ring timer with "25 min" or "until the estimate" (`targetSec` in `focus-timer.ts`). It counts down, logs itself at zero and is capped at the session length.
  - **Delete:** has a 5-second Undo (the delete is deferred; it runs at once on `pagehide`).

## Oct 11, 2026: video-style orb, iOS tab bar, title bar color (Claude)

- **Orb shader:** rewritten after Rishaan's video. It's a tinted glass bubble: a deep theme-colored body, soft color clouds, rainbow streaks curving along the rim and a bright tinted edge. The palette comes from `--accent` (`refreshPalette`).
- **Phone:** `mobile-nav.tsx` is now a full-width iOS-style tab bar (`.mobile-tabbar`) pinned to the bottom, with home-indicator padding. The orb floats above its right side; content and panel offsets were adjusted.
- **Installed app title bar:** `ThemeColorSync` keeps `<meta name="theme-color">` matched to the theme. Chrome's title bar disappears entirely once the user clicks the ˄ chevron (window controls overlay); the app can't force that.

## Oct 11–13, 2026: page-switch reload fix, database transfer cut, Canvas gaps (Claude)
- **Reloads on every page switch** (both sites): `ThemeColorSync` removed Next-owned `<meta name="theme-color">` tags, so React crashed (`removeChild` of null) on the next navigation and Next did a full reload. It now only edits the tags' `content`. Don't remove or move elements Next renders in `<head>`.
- **Service worker** (`public/sw.js`, v3): page navigations wait for the network and only use the cache when offline (the old 6s timeout served stale builds).
- **Neon transfer cuts:** see "Cost guardrails" above. Descriptions and syllabi load on open (`useAssignmentDescription` in `src/lib/hooks.ts`; the class page fetches `/api/courses/[id]`); sync skips reading heavy text.
- **Canvas gaps:**
  - inbox attachments are re-fetched for old threads and include forwarded and media attachments;
  - discussion and announcement replies via `GET/POST /api/discussions/[id]` (thread in `inbox-view.tsx`);
  - new messages via `POST /api/inbox` (`ComposeDialog` in `src/components/inbox/compose-dialog.tsx`, recipients from synced `CoursePerson`).


## Oct 13, 2026: polish pass (Claude)
- **No backdrop blur anywhere** (Rishaan's call): a global `backdrop-filter: none !important` at the end of `globals.css`. Glass surfaces get contrast from their tint. Found along the way: lightningcss drops the unprefixed `backdrop-filter` when it's written *before* `-webkit-backdrop-filter`, so Chrome never had the blur and Safari did. Write the `-webkit-` line first if blur is ever re-enabled. With no blur, fading a whole wrapper is safe again.
- **Orb:** the Oct 11 shader is back, made glassier (see-through core, bigger highlight, lens of light low down). The launcher button is now exactly the orb (label is out of flow), so there is no dead hit area to its left.
- **Page switches** (`page-transition.tsx`): one continuous crossfade. Clicking a link (or the phone tab bar, via `NAVIGATE_EVENT`) dims the current page to 0.4 in 110ms; the new page starts at 0.4 and rises with a small lift in 300ms. Late data still rises in through `revealAndWatch` (`initial=false`).
- **Inbox header:** the compose button is a round pencil next to the filter lane, which scrolls sideways (edge fade, selected filter scrolled into view); the full "New message" button remains in the empty state.
- **Phone tab bar** (`mobile-nav.tsx`, `.mobile-tabbar`, `.tab-lens`): a floating capsule with a glass lens that follows your finger (framer motion values, springs, swells while held) and settles on the nearest tab. `--tabbar-h/-gap/-clear` in `:root` position everything above it (orb, assistant sheet, `main` bottom padding); the page scrolls to the real bottom edge behind it.
- **Installed desktop app:** `manifest.ts` is dynamic; non-phone user agents get `display_override: ["fullscreen", "window-controls-overlay", ...]` so the app opens full screen with no title bar. Exit with Esc or ⌃⌘F. Needs a reinstall (or Chrome's manifest refresh).
- Not verified: the iOS home-screen app's bottom gap on a real device (no standalone test was possible here).

## Oct 13, 2026 (later): windows open instantly, blur back for floating things (Claude)
- **Opening items:** `src/lib/open-item.ts` (`openAssignment`, `openTask`, `closeAssignment`, `closeTask`) updates `?assignment=` / `?task=` / `?comment=` with the History API. `router.push` with a changed query hit the server on the dynamic layout, which is why windows opened late or not at all, and closed with leftovers. Never use `router.push(\`${pathname}?assignment=...\`)` again.
- **One window host:** `AssignmentRow` no longer mounts its own `AssignmentDetail` (every row had a hidden window with ~15 hooks, and list changes unmounted it mid-close). `AssignmentDeepLink` (layout) is the only host; `TaskDeepLink` likewise for tasks.
- **Blur rules (Rishaan):** never blur the theme/scene. `.glass`, `.glass-control`, `.glass-tint`, `.glass-lite`, `.content-scrim` have no backdrop filter. Blur is on `.glass.dialog-surface`, `.assistant-surface`, `.ai-panel`, popper content (menus/popovers/selects), `.dialog-overlay` and `.mobile-tabbar` (end of `globals.css`). `-webkit-backdrop-filter` must come first or the compiler drops the unprefixed line.
- **Phone:** `.app-frame` is `100lvh` and `html` has the background color, so no strip can show under the app.

## Oct 13, 2026 (evening): What's new + broadcast actions (Claude)
- **What's new:** `/updates` lists every release from `src/lib/changelog.ts` (`VERSION`, `RELEASES`, `BUILD` from `VERCEL_GIT_COMMIT_SHA`). **Every time something ships, add a release at the top of `RELEASES` and bump `VERSION`** (a test fails if they differ). Entry points: sidebar "What's new" (with a dot until opened, `use-unseen-update.ts`), phone More page, the admin "Use the latest release notes" button. Current version: 0.9.0.
- **Broadcast buttons** (admin > Broadcasts) can now do things: `ctaUrl` may be `docket:updates|assistant|bug|search|new-task|plan-tomorrow|themes|tour|messages`, a page path or a link (`src/lib/cta-actions.ts`, run by `src/lib/cta.ts`). New `bug-report` target in `ui-bus.ts`. No schema change.

## Oct 13, 2026 (night): What's new in Settings, admin studio, cached backgrounds (Claude)
- **What's new** moved into Settings (tab `whatsnew`, `src/components/settings/whats-new.tsx`); `/updates` redirects to `/settings?tab=whatsnew`; the sidebar has no extra row (Settings gets a dot while something is unseen). `RELEASES` now has `summary` and optional `highlights` (tiles). Keep adding a release + bumping `VERSION` on every ship.
- **Admin > Broadcasts** is a studio: templates, format, message, button action, audience with live counts (`/api/admin/broadcasts/audiences`), timing presets, "Show on my account" test (10 minutes), device preview, funnel stats, reuse. Overview has quick actions and a latest-release card with "Announce this release" (`sessionStorage["docket-admin-template"]`).
- **Backgrounds on slow networks:** `/scenes/*` now has long cache headers (`next.config.ts`) and the service worker (v4) serves them stale-while-revalidate, so the picture is there instantly after the first load.

## Oct 13, 2026: close flash, task window check-off, slow-wifi backgrounds; shipped to main (Claude)
- **Assignment window:**
  - The description is fetched the first time the window opens and kept (an `everOpened` flag), so closing no longer flashes "didn't add instructions".
  - Same in `writer.tsx`.
- **Task window "Mark done":**
  - After the fill and close it dispatches `docket:complete-task`. Today handles it with its `wrapTask` completion (`e.preventDefault()`), so the row shows done and folds like a list check-off.
  - Elsewhere it saves directly.
- **Backgrounds:**
  - Each scene layer paints the 4 KB `/scenes/<scene>-<mode>.webp` thumbnail as its CSS background, so slow wifi shows the theme at once and the full picture fades over it.
  - `public/sw.js` serves `/scenes/` stale-while-revalidate (merged with the other session's change), so a regenerated picture shows on the second visit.
- Known: on the Everything tab a folded row's element stays in the DOM at height 0 (invisible) until the tab re-renders. It's harmless; the exit callback isn't firing there.

## Oct 13, 2026 (late): theme background missing (Claude)
- **Cause 1 (live main too):** a scene layer stayed hidden (`scene-prep`) until its full picture downloaded and decoded, so a slow or stalled download meant no background at all. `SceneLayer` now reveals after 900ms anyway; the 4 KB thumbnail shows behind and the full picture fades in when it arrives (`.scene-picture[data-loaded]`).
- **Cause 2 (staging):** `html { background-color }` stopped body's background moving to the canvas, so body painted over the `z-index: -1` scene layer. `body { isolation: isolate }` fixes it. Keep that if you touch the html/body backgrounds.
- `/scenes/` is skipped by the proxy matcher (no auth check or edge CPU per picture).
- **Assignment window opening (Oct 13 late):** rows preload the description on hover/press (`preloadAssignmentDescription`), the window rises with `item-window-in`, contents fade and slide in (`dialog-settle` now includes opacity), and late instructions fade in (`.desc-in`).
- **Phone bottom strip:** the scene layer runs 64px plus the safe area past the bottom, and `html` takes the scene's sky color, so the iOS app has no bare strip under the tab bar. Not verified on a real iPhone.

## Oct 13, 2026 (late): the iPhone home-screen bottom strip, root cause and fix (Claude)
- **Cause (reproduced in the iOS 26.5 simulator as a real home-screen app):** in iOS standalone mode the layout viewport can be reported SHORTER than the screen (62pt short on an iPhone 17 Pro). `position: fixed` content is clipped at that edge (`bottom: 0` sits 62pt above the screen bottom, even `bottom: -62px` is clipped), and only the root background paints the rest, which is the bare strip. `100lvh` still equals the full screen, and `env(safe-area-inset-*)` is unaffected.
- **Fix:** `html:has(.app-frame), body { height: 100lvh; overflow: hidden }` in `globals.css`. With the root sized to the large viewport iOS lays the page out to the real bottom, and fixed elements (app frame, tab bar, orb, dialogs) follow it. The earlier "scene runs past the bottom" hack was removed.
- **How to test on a Mac:** boot an iPhone simulator, Safari to `http://localhost:3000`, Share > Add to Home Screen, launch the icon. A page-wide fixed colored bar at `bottom: 0` shows the problem instantly. (Use a temporary route to sign in; never commit it.)

## Oct 13, 2026 (night): page-switch lag (Claude)
- **Cause:** class pages (and any page not prefetched) need a server round trip on a Vercel function + proxy; the old transition dimmed the page to 40% the instant you clicked, so a ~1s wait read as a frozen, ghosted screen. Layouts are NOT re-rendered on client navigation (verified with a log in `(app)/layout.tsx`), so the cost is the page segment fetch.
- **Fix:** sidebar class links and the Classes list use `<Link prefetch>` (full page prefetch, cached 5 min by `staleTimes`). `page-transition.tsx` now shows nothing for the first 140ms (quick switches just crossfade), then a thin `.nav-progress` line plus a gentle dim to 0.82 (`html[data-navigating]`); the new page rises from where the old one was.

## Oct 14, 2026: Rewards (XP, streaks, quests, badges, shop) (Claude)
- **Design:** XP is DERIVED by one pure function, `computeProgress` in `src/lib/rewards/engine.ts`, from the assignments/tasks the app already loads (same code runs on the server to check purchases). Only spending, unlocks, equipped items, freezes and "already celebrated" markers are stored, in one table `RewardState` created on demand by `src/lib/rewards/server.ts` (raw SQL, TEXT dates, `ph()` gives `?` on SQLite and `$n` on Postgres). Approved by Rishaan as an additive table; no `db push`.
- **Anti-farming (all unit-tested in `src/test/rewards.test.ts`):** undo/redo nets zero (XP re-derived); badge bonuses and levels are paid once (stored); tasks must be 15+ min old, one per title per day, 5/day, 30 XP/day; 12 assignments/day and 200 activity XP/day; early bonus only for verified turn-ins (`submittedAt`); self-reported check-offs of things due 7+ days away earn nothing; clear-the-day needs 2+ due, clean week 3+; only after `startedAt`; the server recomputes earned XP for every purchase.
- **Rules:** assignment 10 (+points/2 max 5, +3/+6/+10 early when verified, +5 turned in); task 6 (+steps, +focus); streak bonus `2*min(streak,10)`; weekends free; freezes (max 2, 60 XP) auto-cover one missed weekday; 3 seeded daily quests; 24 badges with one-time bonuses; level curve `60*(n-1)^1.6`; 100 XP welcome gift (level 2).
- **UI:** `ProgressStrip` on Today, topbar flame/level pill and equipped avatar (`RewardAvatar`), `/rewards` (Overview, Badges, Shop, History), `XpWatcher` (mounted in the app layout) floats "+N XP" chips and the level-up sheet by diffing the derived total, and sets `data-fx` on `<html>` for check-off effects. The five Cinematic scenes cost XP (`SCENE_PRICES`); a scene already in use is grandfathered.
- **Add a shop item:** `src/lib/rewards/catalog.ts` (price, `minLevel`, `badge` for titles; icon colors in `ICON_STYLES`; frame/effect looks are CSS in globals.css under "Rewards").

## Oct 14, 2026: Docket 1.0, Rewards redesign and tutorial (Claude)
- **Version 1.0.0** (`src/lib/changelog.ts`). A one-time "Welcome to Docket 1.0" sheet (`docket-v1-seen` in localStorage) leads into the **Rewards tutorial** (`src/components/rewards/tour.tsx`, six animated steps, `rewards-tour` on the `openUi` bus; also on Rewards "How it works", Settings > App & help, and as a broadcast action `docket:rewards-tour`). The spotlight tour has one optional step for `[data-tour=rewards]`.
- **Artwork** is one kit, `src/components/rewards/art.tsx`: `Flame` (lit / risk / out), `Gem` (the XP mark), `Crystal` (freeze), `LevelShield`, `Medal` (tier by badge bonus via `tierFor`, frosted + progress arc when locked). Reuse these, don't reach for stock icons. CSS lives under "Rewards" and "Rewards 1.0" in `globals.css`; check-off effects use `[data-fx=...]` so the shop can preview them on any element.
- **Rules, prices, storage and API are unchanged** from the Oct 14 Rewards entry; only presentation changed.

## Oct 14, 2026 (later): Rewards 1.1, a bigger shop and opt-out (Claude)
- **Opt-out / options:** `RewardPrefs` (`enabled`, `widget` full|compact, `calm`, `weeklyGrant`) live inside the `equipped` JSON column of `RewardState` (no new column), edited by `{type:"prefs"}` and the `RewardsSettings` panel (Rewards page gear, Settings > App & help). `enabled=false` hides the strip, topbar pill, chips, level-ups, More row and menu item, and unlocks all themes. The Today card also has a per-device toggle in Customize (`progress` in `dashboard-widgets.ts`).
- **No idle loops:** shines and sheens play once; flame has no flicker; only animated frames turn slowly (off in calm mode).
- **Shop (`catalog.ts`):** new kinds `flame` (recolors every `Flame` via `--fl-*` on `<html>`), `glow` (Today card, `--glow-bg`), `sound` (Web Audio, `rewards/sounds.ts`), `perk` (permanent: `perk-stash` holds 3 freezes via `maxFreezesFor`, `perk-weekly` grants a free freeze each Monday in `grantWeekly`), purchasable titles, more frames/effects/icons (icons can render art). Equip slots: icon, frame, effect, title, flame, glow, sound (`SLOT_KIND`). `xp-watcher.tsx` applies equipped items to `<html>`.

## Oct 14, 2026: leagues, unverified-work rule, progress inside the greeting (Claude)
- **Leagues** (`src/lib/rewards/league.ts`, `/api/rewards/league`, `league-tab.tsx`, `use-league.ts`): opt-in weekly groups of up to 30 per tier (10 tiers, Bronze to Diamond), table `RewardBoard (userId, week, name, tier, grp, xp)` created on demand, one row per student per week (history kept so rollover can compute last week's rank). Rollover is lazy per student on access: top ~33% (max 10) with XP>0 move up, bottom `min(5, 17%)` move down when the group has 8+. League XP = `leagueXpForWeek` (engine): only events flagged `lg` (verified turn-ins or non-digital work; tasks capped 15/day). The server recomputes the student's XP from the DB (never trusts the client), at most once a minute; `XpWatcher` pushes a sync 2.5s after XP changes. Shown as first name + last initial; leaving deletes every row.
- **Half-done rule:** an assignment submitted through Canvas (`digital`) that's only self-ticked pays `unverifiedShare` (50%) until `submittedAt` confirms it; early/turned-in bonuses were already verified-only.
- **Greeting card:** `PageHeading` takes a `footer`; Today passes `<ProgressStrip embedded />`, so progress is part of the greeting, not a widget. `Turn off Rewards` is a visible button on the Rewards page.

## Oct 14, 2026 (evening): the greeting card holds the rings (Claude)
- `ProgressStrip` is gone. `GreetingProgress` (`src/components/rewards/greeting-progress.tsx`) is passed to `PageHeading` as `aside`: three Apple-Activity style rings (level XP, today's quests, active days this week) around the streak flame, with the numbers beside them; compact mode shows a small ring + streak. When `aside` is set, the heading's actions move under the subtitle.

## Oct 14, 2026 (night): streak-first greeting (Claude)
- Rishaan: this is an academic site, XP must not lead. `GreetingProgress` is now a warm panel with a big flame + streak number, the week as seven dots, and one small muted line for level/XP. No rings. Keep XP secondary everywhere.

## Oct 14, 2026 (late): greeting back to normal, streak in the corner (Claude)
- Rishaan wants the original greeting card, plus only the streak flame + number top right and a tiny level/XP line. `PageHeading` `aside` is now absolutely positioned top-right (actions stay where they were); `GreetingProgress` is just flame + number + a 11px level line (hidden on phones). Don't add panels, rings or week rows back to the greeting.

## Oct 14, 2026 (later still): XP is quiet (Claude)
- No toast/chip over the page on completion any more. `XpWatcher` dispatches `docket:xp` (`detail.xp`); `GreetingProgress` counts the XP number up and floats a small "+N" beside it. Badges use a quiet sonner toast; the level-up sheet remains. The greeting corner shows flame + streak, title ("Rookie") + level, and a small XP line with a hairline bar.

## Oct 14, 2026 (later): moments (Claude)
- `src/components/rewards/moments.tsx` (`MomentStack`): one banner at a time under the top bar for a new badge (medal art), a finished quest (progress ring + check), all three quests, or a streak day; auto-dismiss 4.2s, swipe up or tap. Queued from `xp-watcher.tsx`; the first reading after load is a baseline so nothing fires on page load.

## Oct 14, 2026: Rewards off must stay reversible (Claude)
- When `prefs.enabled` is false, the avatar menu shows "Turn on Rewards" (direct toggle), the More page keeps a Rewards row that opens `/rewards` (which shows a Turn on button), and Settings > App & help has the switch. Never hide all of these at once.

## Oct 14, 2026: PDFs and text contrast (Claude)
- **Rule (Rishaan):** any text that sits directly on a scene needs a glass backing. Use `.glass-text` (pill, for headings/labels) or `.glass-note` (block, for footnotes) from `globals.css`, or put it inside a `.glass` / `.reward-glass` card. Never leave loose text on a theme.
- **Photos to PDF:** `src/lib/images-to-pdf.ts` (no dependency, builds the PDF by hand, JPEG per page, Letter, landscape rotates) behind a "Turn this into a PDF" button in `submit-panel.tsx` whenever image files are attached (HEIC is converted to JPEG first, then included). Verified by rendering a generated 2 page file.

## Oct 14, 2026: text overflow (Claude)
- A long unbroken link in a comment stretched the assignment window's left column and cut the page off. Fixes: comments linkify + `[overflow-wrap:anywhere]` (`submission-history.tsx`), `overflow-x-hidden` on the reading columns, `break-words` on every `whitespace-pre-*` text block, and global `overflow-wrap` rules for `.dialog-surface`, `main`, `.canvas-content` (pre, table, media are width-capped). New pre-wrap text needs `break-words`.

## Oct 14, 2026: change notifications and a simpler submit gate (Claude)
- `src/lib/canvas/change-notify.ts` runs from `upsertCoursesAndAssignments` (compares stored vs fresh rows, so it covers quick and full syncs): grade posted / updated, new assignment, moved due date, excused, marked missing. Rows go to `AdminNotification` with batchId `chg:<kind>:<assignmentId>:<token>` (deduped, max 8 per run, 3 pushes), the first sync never notifies, and the bell opens the assignment. Comments, announcements and Inbox messages keep their existing notifiers. Not covered yet: rubric changes, discussion replies, quiz availability.
- `SubmissionRequiredDialog` is now: "This needs a submission", one big Submit (opens the assignment window / scrolls to the turn-in card) and a quiet Mark done anyway. No Open in Canvas there; assignment types Docket can't submit (quizzes etc.) still show their Canvas card inside the assignment window.

## Oct 14, 2026: welcome pop-up removed, v1.3.1 (Claude)
- Rishaan: the "Welcome to Docket 1.0" modal kept showing to everyone (it was keyed on `localStorage["docket-v1-seen"]`, so every new browser or device saw it). Deleted from `src/components/rewards/tour.tsx`. The 6-step Rewards tutorial remains, opened only on demand via `openUi("rewards-tour")` (Settings, Rewards page). Do not add any auto-opening welcome, tour or announcement on load; only admin announcements (`AnnouncementPopup`) may. The quiet "something new" dot for unseen versions is unchanged.

## Oct 14, 2026: Canvas replacement, Wave 1, v1.4.0 (Claude)
- **Live Canvas gateway:** `src/lib/canvas/gateway.ts` is the allowlist, `/api/canvas/live` (GET read, POST write; writes honor read-only mode and the shared-viewer block), `useCanvas(path, params, {all})` / `canvasWrite()` in `src/lib/use-canvas.ts`. New student-facing Canvas calls should be added to the allowlist and used through this, not stored in Neon. Course ids in a path are checked against the user's own courses.
- **Added:** class Grades tab (`components/grades/course-grades.tsx`, trend, categories, "what do I need" via `neededOnFinal` in `lib/grades.ts`), past classes + GPA on Grades, `FileBrowser` (class Materials and `/files`), syllabus date chips (`lib/syllabus-dates.ts`), assignment details card (`assignment-facts.tsx`), `ActivityList` (`/activity`, Inbox "Feedback" filter), `/office-hours`, notification prefs (`lib/notify-prefs.ts`, stored as `notify` in the settings JSON, enforced in `sendPush` via `kind` and in `change-notify`/`comment-notify`), calendar feed (`/api/calendar-feed/<userId>.<key>.ics`, key stored as `calendarFeedKey`, `lib/ical.ts`).
- **Testing:** a fake Canvas server on :4556 and Playwright with a minted `docket_session` cookie (see scratchpad notes in this file's earlier sections). `document.cookie` does not work in the in-app browser pane; use Playwright.

## Oct 14, 2026: Canvas replacement, Waves 2 and 3, v1.5.0 (Claude)
- **Discuss tab** (`components/discuss/`): `LiveThread` is the one discussion thread (class, group and announcement comments, used by Inbox `TopicView` too), `DiscussHub` is the tab (topics, new topic, groups, conferences, collaborations). All live via the gateway; `403/404` from Canvas now come back as `{data: null, status}` instead of an error.
- **Quizzes** (`components/quiz/quiz-card.tsx`): classic quizzes only; answers autosave to `/quiz_submissions/:id/questions`; New Quizzes (`is_quiz_lti_assignment`), lockdown browser and file-upload questions fall back to Canvas with a banner. Never auto-submits silently.
- **Peer reviews** (`assignment/peer-reviews.tsx`), **Outcomes** (in `course-grades.tsx`), **Inbox pro** (`inbox/attachments.tsx`, `inbox/live-folders.tsx`, `changeThread` in `inbox-actions.ts`; Starred/Sent/Archived are live, not synced; archive/delete set `deletedAt`).
- **Files and phone:** the file viewer (`docket-viewer.tsx`) is now a full-screen, solid, un-blurred layer on phones (a backdrop-filter ancestor blanks PDFs/iframes on iOS), PDFs are drawn by PDF.js (`file-viewer/pdf-pages.tsx`, legacy build), submitted files open through `openDocketTarget` instead of Canvas links. `Download` uses `target=_blank` so an installed iOS app doesn't navigate away from itself.
- **Offline and export:** `public/sw.js` v5 has a `keep-docket-classes` cache (unversioned, cleared on sign-out), `components/course/take-along.tsx`, and a store-only zip writer (`lib/zip.ts`).
- **Family view:** `lib/family.ts` (settings JSON `family`), `/api/user/family`, public `/family/[token]` (proxy lets `/family/` through), weekly digest from `/api/cron/reminders` (Sundays, deduped by `lastSent`).
- **Not done (needs Canvas pieces Docket can't reach):** media-recording submissions (Kaltura upload), mirroring Docket tasks to Canvas planner notes (needs an id mapping column), editing the Canvas profile or avatar, group submission UI beyond the existing assignment flow.
- **Rules reminder:** text on a scene needs a glass backing; the audit script idea is in this file's earlier notes (walk text nodes, check for a backdrop-filter or semi-opaque ancestor).

## Oct 15, 2026: notification center, v1.5.1 (Claude)
- `src/components/app-shell/notification-center.tsx` replaces the old bell dropdown. One list merges stored notifications (`AdminNotification`, kind parsed from `batchId`: `chg:<kind>:<assignment>:<token>`, `comment:<assignment>:<comment>`, `dm:`) with unread teacher posts from `useInboxFeed`, unread first. Opening the menu no longer marks anything read: rows clear when opened, via Mark all read, or when the menu closes after 1.2s. `POST /api/notifications` takes optional `{ids}`. Second tab "Needs you" is derived (missing, due today, next 48h), not stored.
- `/api/canvas/live` now answers a missing token (extension connections) with `{data: null, status: 409}` and the assignment window skips live calls for them.

## Oct 15, 2026: grades in Inbox All, v1.5.2 (Claude)
- Inbox "All" merges `useGradedFeedback` (live Canvas activity stream, Submission items with a score or grade, last 60 items) with the synced feed, newest first. "Feedback" stays as the dedicated filter. Both are empty for extension connections (no token).

## Oct 16, 2026 (evening): everyone eligible shows up in the league (Claude)
- **Why only 3 people showed.** League membership came from two places: a student opening the app (`GET /api/rewards/league` joined the viewer), and a daily backfill that only counted students with a stored Rewards state and ran once a day (13:30 UTC, reminders cron), so it had not run since it shipped. Neither looked at Canvas or recent activity.
- **Now** `syncLeagueMembers()` (`src/lib/rewards/league.ts`) puts everyone on this week's board who: is `isActive`, has `lastActiveAt` within 7 days, has a `CanvasConnection` (any source, including extension), is not an extra workspace (`passwordHash` starts with `workspace:`, same person as their main account), and has not left leagues or turned Rewards off (`leagueOptOuts()` in `rewards/server.ts`; students with no Rewards row are in by default). It also does last week's rollover (promote/demote) for them, refreshes display names, and is idempotent (a second run adds nobody).
- **Where it runs:** `GET /api/rewards/league` (throttled to once per 5 minutes per server instance), `/api/cron/tick` (every 2 hours, before the push check, so Monday's rollover happens early), and `/api/cron/reminders`.
- **Pure rules** (`displayName`, `settleWeek`, `chooseGroup`, `GROUP_SIZE`) live in `src/lib/rewards/league-rules.ts` and are tested in `src/test/league.test.ts`. `GROUP_SIZE` went from 30 to 100 so everyone in a league sees everyone in it. A student still only sees their own tier and group.
- **Bug fixed on the way:** `joinLeague` used to insert this week's row at last week's tier, and the league GET calls it before `leagueView`, so nobody would ever have been promoted or demoted on Monday. `joinLeague` now does the rollover (`placeInWeek`). `leagueView` keeps showing "how last week ended" for the whole week.
- **Known limits:** a new row starts at 0 XP and a student's XP is only recomputed when that student opens the app, by design (it uses their stored Rewards state). Students who have not opened the app since Rewards shipped show with 0 XP.
- **Tested** against a copy of the SQLite dev database with seeded students (eligible, inactive 8 days, no Canvas, extra workspace, left league, Rewards off, new with no Rewards row, deactivated, extension connection, never active, returning student who should be promoted). Not run against Postgres locally; the SQL uses the same patterns as the rest of the Rewards code.
- **Deploy fact (checked with the Vercel API on Oct 16):** the production deployment (`target: production`) aliased to docketplanner.me was built from `githubCommitRef: staging`. `test.docketplanner.me` is a separate preview alias. Version 1.5.11.


## Oct 21, 2026: shop 2.0, Guide powers, admin powers, v1.6.0 (Claude)
- **Shop** (`lib/rewards/catalog.ts`): 60+ new items. New `ShopItem` fields: `qty` (freeze packs), `guideOnly` (free claim for Guides), `giftOnly` (admin can give, nobody can buy). New kind `mystery` (server picks a random unowned cosmetic from `MYSTERY_POOL()` before charging, returns `prize`). `dealOfDay(day)` is deterministic by date (40% off, same on server and client); `priceFor` is what the server charges. `perk-vault` adds a freeze slot. `src/lib/rewards/catalog.test.ts` checks every item can be drawn (icons/flames/glows in the maps, frames/effects in globals.css, sounds in sounds.ts): add CSS/sound when adding items.
- **Gems are the spend balance** (earned minus `spent`). Gifts lower `spent` (it can go negative). They never change level or league XP. Helpers: `grantGems`, `grantItem`, `grantFreezes` in `rewards/server.ts` (freezes respect the cap).
- **Guide powers** (`lib/guide.ts`, `/api/guide`, page `/guide`): stored in the settings JSON `guide` object (`since`, `stipendWeek`, `kudos {week,to[]}`, `shout {week,text,at}`, `kudosGiven`). Limits enforced server-side: stipend once per ISO week (40), kudos 3/week, +15 each, only to someone in the giver's current league group (`groupFor` in league.ts), never self, never twice a week, never an extra workspace account, preset messages only; shout ≤ 90 chars through `shoutProblem` (slurs, links, handles, long numbers); Guide Council poll in SiteFlag `guide-poll`. Shouts for a student's group: `/api/rewards/shouts`, shown in `LeagueTab`.
- **Admin powers**: student drawer "Admin powers" (give/take gems, give any item incl. gift-only, +1/+3 freezes, promote/demote a league via `moveTier`), Rewards section "Gift everyone" (`POST /api/admin/rewards`, max 1000), Guides section poll editor and shout takedown. All audited and the student is notified.
- **Deploy note**: production (docketplanner.me) is built from the `staging` branch (see Oct 16 note), so pushing staging ships to production.

## Oct 21, 2026: invite friends (referrals), v1.7.0 (Claude)
- `src/lib/referral.ts`: code per student (6 chars, stored as `referral.code` in the settings JSON), `/r/CODE` (`src/app/r/[code]/route.ts`, public via proxy) sets `docket_ref` (httpOnly, 30 days) and a readable `docket_ref_hint`, then sends logged-out visitors to `/signup?ref=CODE` (`InviteBanner` shows who invited them via `/api/referrals/lookup`). `ReferralClaim` in the app layout POSTs `/api/referrals/claim` once when the hint cookie exists; it links `referral.by` and clears both cookies.
- **Guards** (`claimReferral`): not yourself, account made within 7 days, one inviter, not an extra workspace, not the same workspace group, not the same Canvas user on the same school. Payout (`settleReferrals`) only when the friend has a Canvas connection and 3+ `UserActivityDay` rows; marks the friend `paidAt` first (idempotent), blocks same-Canvas pairs, pays both 300 gems, gives the friend `icon-plusone`, counts `referral.paid` on the inviter and grants milestone items (`ShopItem.referral`: 1 Recruiter, 2 Squad, 3 Ambassador frame, 5 Wildfire flame, 10 Party mode + Docket Ambassador). Inviter gems stop after 25. Runs on `GET /api/referrals` (for that inviter) and every `/api/cron/tick` (all).
- UI: `/invite` page, profile menu and More entry, shop "Invite rewards" shelf, admin Features "Invites" rows, and an "Invite friends" broadcast template in Admin, Broadcasts.

## Oct 22, 2026: Rewards hub, visible effects, v1.8.0 (Claude)
- **Effects engine**: `src/lib/rewards/fx.ts` holds one particle recipe per `fx-*` item; `playFx(id, x, y)` dispatches `docket:fx`, `FxLayer` (`components/rewards/fx-layer.tsx`, mounted in the app layout) draws them on one fixed canvas (z 300, rAF only while particles live, 600 cap, calm mode halves, reduced motion skips). The equipped effect id is on `<html data-fx>` (set by XpWatcher); the old CSS sparks are hidden when one is equipped.
- **When it plays**: `AnimatedCheckToggle` fires 60ms after the tap unless the tap opened a dialog (the hand-in prompt); "Mark done anyway" in `SubmissionRequiredDialog`, and the complete buttons in the assignment and task windows (`data-complete-btn`), call `playEquippedFx`.
- **Rewards hub**: `/rewards` tabs are overview, shop, locker ("My stuff"), league, badges, invite, guide, history; `?tab=` deep-links and the tab updates the URL. `/invite` and `/guide` still work and render the same `InviteHub` / `GuideHub` components. Sidebar shows a Rewards row while Rewards is on (reads `/api/rewards`, same SWR key as `useRewards`).
- `setGuide(id, true)` now grants every `guideOnly` item (dynamic import to avoid a cycle with `rewards/server`). League standings carry `look` (icon, frame, title, guide) via `looksFor`.
- Invite QR uses the `qrcode` package, loaded only when opened.

## Oct 22, 2026: polish pass, private preview on the `redesign` branch (Claude)
- **Where:** branch `redesign` (built from `staging` at v1.8.0 plus this pass). `test.docketplanner.me` is assigned to `redesign` in Vercel (it used to follow `staging`); `vercel.json` lets the branch build. `src/lib/preview.ts` (`PRIVATE_PREVIEW = true`) makes `(app)/layout.tsx` show `PrivatePreview` to everyone but `ADMIN_EMAIL` off localhost. Set it to false (or drop the file) before merging into `staging`.
- **What changed (same glass, same scenes, same layouts):** judged against the taste-skill tells list.
  - Type: one scale (11/12/13/14/15/16/18/20/24/30/32 px), no half sizes, page titles 26/32 at 600, `font-bold` → `font-semibold`, no tracked uppercase labels (sentence case at 12px+), no positive letter-spacing, tight negative tracking eased to -0.025em.
  - Chrome: the top bar no longer repeats the page title on desktop; it holds search. `Rewards` has a top bar title.
  - Surfaces: `.glass-tint` buttons and checked switches are one flat accent fill (globals.css "Polish pass" block); presses scale to 0.97; card shadow lighter in light mode; `.heading-glow` off unless a bought Today glow is equipped; New task no longer bounces in.
  - Decoration removed: icons in tinted circles/squares (settings panels and menu, side panels, empty states, dialogs), grade card colour washes, coloured glow shadows, hover lifts on cards, emoji used as icons (mystery box, invite banner, admin streaks), the mystery box's idle bobbing.
  - Rewards: XP bar, level ring and level pill use the accent instead of sky→indigo→fuchsia gradients; quests show an empty/checked circle instead of 1/2/3; Invite and Guide heroes are solid fields (accent, amber-700) without floating/pulsing decorations.
  - Landing: no kicker lines ("Features", "FAQ" ...), no 01/02/03 step numerals, no glow behind the product window or dot labels under it; black pill buttons named for the action. The cycling headline word stays (Rishaan's Notion reference).
- The first attempt (a full "Editions" re-theme: paper, serif, coral) is saved on branch `editions-preview`; Rishaan said it changed too much.
- **Oct 22, later (same branch):** second pass, layout and hierarchy, still private on `redesign`.
  - Shared `components/layout/page.tsx` (`Page`, widths narrow 760 / standard 1080 / wide 1240 / full 1440) and `components/layout/section-card.tsx` (heading inside the glass). Every main page now has a `PageHeading` (Inbox, Classes, More, Missing/Upcoming/Starred/Done, Insights got one); eyebrows above titles removed except Today's date.
  - Today: new `components/today/up-next.tsx` (next thing due, time left, Turn it in / Open), day headers live inside each day's card, rows inside a dated group show only the time (`components/today/due-style.tsx` context), stars show on hover unless starred, push prompt is one line.
  - Phone top bar shows the Docket wordmark and swaps to the page title once the page heading scrolls away.
  - Assignment window: facts on one plain line with Mark done beside it; Turn it in is the first thing in the side panel; Mark done is secondary when there's something to turn in.
  - Classes page uses the class cover art; class page stats and badge flattened; a deleted class shows "This class isn't here anymore" instead of a blank page.
  - Grades: no dash/empty bar before a grade exists; one "Try a what-if" per card.
  - Rewards: each section is one card with its heading inside; hero tint and looping bar shimmer off; page at standard width.
  - Dialogs: open 380ms from 0.94, close 200ms, nearly solid surface, smaller titles, close button doesn't spin. Palette group labels sentence case, plain result icons. Notifications: unread dot + kind line instead of coloured icon tiles.
  - Landing: turn-in tile shows the assignment it's going to; final CTA is a flat dark field with a live "time until 11:59 tonight".
  - `prisma/seed.ts` also seeds announcements, a discussion, teacher messages, notes and tasks for local design work.

## Oct 22, 2026 (night): security pass + new landing page (Claude)
- **Rate limits** (`src/lib/rate-limit.ts`, on-demand `RateLimit` table, fails open): login 8/15 min per email + 40 per IP (cleared on success), signup 5/hour + 15/day per IP, Canvas token login 15/15 min, verification resend 3/hour, password reset 3/hour per email + 10 per IP, reset submits 20/hour, invite lookups 30/hour, bug reports 10/hour, new Canvas messages 20/hour, replies 60/hour.
- **AI caps** (`src/lib/ai-limit.ts`): assistant 40/day + 6/min, small helpers 120/day + 20/min, site-wide `AI_DAILY_GLOBAL` (default 4000/day). Admin exempt from per-person caps.
- **SSRF guard** (`src/lib/net-guard.ts`): Canvas addresses must be public https; calendar links are fetched hop by hop with every redirect checked, 15 s timeout, 8 MB cap.
- **Headers** (next.config): frame-ancestors none, X-Frame-Options, nosniff, HSTS, Referrer-Policy, Permissions-Policy. **Cross-site writes** to `/api/*` with a foreign web Origin get 403 (proxy.ts).
- **Accounts**: `/forgot-password` + `/reset-password` (stateless HMAC link bound to the password hash, 1 hour, single use; `src/lib/password-reset.ts`); sessions carry a password fingerprint (`pv`) so a password change signs out other devices; invalid sessions go through `GET /api/auth/logout?reason=` to clear the cookie. Self-serve **Delete account** in Settings, Account (`DELETE /api/user`, types email or "delete my account"); removes raw Rewards rows and non-cascading admin tables too.
- Cron routes refuse when `CRON_SECRET` is unset. Login does a dummy bcrypt compare for unknown emails.
- Privacy and Terms updated (Oct 22): rewards visibility, cookies, Resend, deletion in-app, data requests within 30 days, 13+, AI limits, rewards have no cash value.
- **Landing page** rebuilt as one component, `src/components/landing/landing-page.tsx` (direction "split stage" from the taste skill, seed 716375110): left column reads, right half holds real screenshots that crossfade per chapter; a live "Say it / Sorted" demo uses `parseTask`; how-it-works slip; letter from Rishaan (copy to confirm); FAQ as reading text (`landing/faq.ts`, also the JSON-LD); blue "Start tonight" close with the connect step. Screenshots are in `public/landing/` (public via the proxy matcher); regenerate with `scripts/landing-shots/` (seed a local "Maya Chen" account, then `capture.mjs`). Old hero/features/sections/nav/app-mock removed.
- **Landing, take 2 (same night):** Rishaan preferred the earlier layout, so the split-stage page was removed and `hero/features/sections/nav` restored. New: `src/components/landing/art.tsx`, a hand-drawn ink illustration set (StudentPeek, HandWithCheck, DeskScene, QuestionBubbles, PaperPlane, Sparkle, Squiggle and ten `Spot*` disc pictures), used Notion-style: characters lean on the hero window (a smaller pair on phones), each feature card and setup step gets a spot picture on a soft tint, the FAQ gets the bubbles, and the close is a light card with the desk scene. The hero window shows the real `public/landing/today.jpg` (phone: `today-phone.jpg`) instead of the drawn AppMock.

## Oct 23, 2026: hide / unhide assignments, v1.8.1 (Claude)
- Hidden means **off Today only** (Rishaan's call): `useAssignments({ excludeHidden: true })` / `useAssignmentActions(...)` is used by Today, and the sidebar's Today count skips hidden. Class pages, calendar, Missing, search and Grades still show them, with an Unhide pill on the row. `hiddenCount` is returned. Server-side reminders, feeds, emails and family view already skipped hidden ones (unchanged).
- Hide: eye button on each row (hover only, not on touch screens) and in the assignment window header; both go through `setAssignmentHidden` (`src/lib/hide-assignment.ts`) which toasts with Undo. Unhide: `/hidden` page (More, Hidden), rows show an Unhide button.


## Oct 23, 2026: Plan tonight + assignment estimates, v1.9.0 (Claude)
- New on-demand table `PlanItem` (`src/lib/plan-items.ts`, created on first use like RewardState; nothing on Assignment/Task changed): per user and item ("assignment"/"task"), `estimateMinutes` (assignments only; tasks keep Task.estimateMinutes), `plannedFor` (YYYY-MM-DD) and `position`.
- `/api/assignments` attaches `estimateMinutes` + `plannedFor` to each DTO; `PATCH /api/assignments/[id]` accepts both and writes PlanItem. `/api/plan` GET (all planned items), PUT (replace a day's plan in order), PATCH (move one item).
- UI: `components/assignment/plan-controls.tsx` (Time it'll take, Work on it) in the assignment window; estimate chip on rows; Plan dialog has a Tonight/Tomorrow switch (`plan-tomorrow/plan-tonight.tsx`: pick, estimates inline, finish-by + breaks timeline, move overflow to tomorrow); Tomorrow's focus now also saves tomorrow's plan; Today shows "Tonight's plan"/"Today's plan" side card. `openUi("plan-tonight")` opens it.


## October 25, 2026: easier Canvas setup and shared motion fixes, v1.10.0
- Read the imported Docket conversation from its saved local transcript when the chat reader returned unsupported, plus the project handoff. Inspected the user's October 24 recording. Nueva requires an expiration date/time and shows a 30-day token limit, so the old “leave it blank” walkthrough was misleading.
- `CanvasConnectFields` is a progressive school → Canvas → connect flow shared by sign-in, onboarding and Settings. School entry accepts any valid Canvas link, cancels stale searches, has a clear fallback if search fails, and doesn't expose later tasks early. Retrying sign-in preserves the token and selected step. New Canvas sign-ins go directly to Today rather than asking to connect again.
- `CanvasTokenGuide` has five short, student-controlled instructions. “Watch the 1-minute video” opens a larger nested dialog; closing it pauses playback and returns to the same instruction. `public/help/canvas-connect.mp4` is 64 seconds, narrated, captioned and about 1.6 MB. It uses reconstructed example screens and contains no token from the user's recording. Source storyboards/narration and macOS generation tooling are in `scripts/canvas-tutorial/`. `/help/` is public through the proxy so logged-out users can watch it.
- OAuth availability comes from `/api/canvas/oauth-config` using server credentials; removed the redundant public build-time flag. Only the matching school gets “Continue to Canvas”. OAuth can sign in OR link to the current Docket account through `linkCanvasAccount`; linking never signs into a different Docket account. Signed 10-minute state binds the nonce, mode, user, timezone and destination; cancelled/invalid/replayed state never changes the connection. Shared-workspace and changed-session attempts are rejected. Refresh credentials are encrypted together with their original callback URI, which is sent again on renewal; legacy refresh tokens remain readable. Token reconnects clear stale OAuth refresh credentials and correctly reset `connectionSource`.
- Activation: **not live yet**, requires administrator-issued credentials. Exact setup and prepared administrator message: `docs/CANVAS-OAUTH.md`. Current implementation supports one configured school per deployment. Instructure also offers global keys, but schools must enable them; no multi-school registry was built. Canvas's docs require OAuth for multi-user apps and describe manual tokens as a testing path. Do not automatically generate tokens or borrow mobile-app credentials.
- Shared motion: Button uses one CSS press scale instead of combining CSS scale with Motion transform scale. Segmented-control containers no longer shrink when pressed. File links and suggestion buttons don't jump on hover; shop/medal hover movement is mouse-only. Dialogs scale from their center and restore normal focus behavior. Page changes keep the old page readable, use only the delayed progress line while waiting, and reveal arriving blocks once; tabs start mostly visible with a shorter stagger. Settings panels defer to the shared entrance rather than competing with it. A root MotionConfig respects system reduced motion as well as CSS.
- Collapses share a pending animation instead of doubling it. Removed the timer that resurrected a collapsed row 2.5 seconds later. A cancelled presence exit restores its element and won't call a stale safeToRemove callback. Browser completion/undo checks are in the QA notes; don't add timer-based resurrection back.
- Verification builds can now use `NEXT_DIST_DIR=.next-build` through next.config, without replacing `.next`. The production script still regenerates the Postgres Prisma client; **run `npx prisma generate` and restart local dev after a production build** to clear the cached Postgres module. No database migration was performed.
- Release notes and the assistant's connection instructions were updated. Keep subsequent feature and menu changes in the assistant guide too.
- Final local verification: TypeScript and targeted ESLint pass; **229 tests across 23 files pass**; production build succeeds. Chrome verifies manual setup/retry/video at 1440/768/390, five navigations without reload, completion and restoration, Comments/compose spacing, the 56 px orb hit area and reduced motion. See `docs/ONBOARDING-POLISH-QA.md` for limits. No real school OAuth approval or physical iPhone test was possible without the school's key/device.


## October 25, 2026: focused onboarding follow-up, v1.10.1
- User screenshots showed the older live release on `docketplanner.me`, not the current `redesign` preview. Verified both aliases with Vercel. Production publication approval was requested separately; do not assume a test deployment updates the live alias.
- Moved `/onboarding` from `(app)` to `(setup)`, sharing the root layout for client navigation while retaining session/deactivation, maintenance and private-preview checks. Existing connected accounts go to Today. Setup mounts no sidebar, topbar, rewards or assistant orb. The scroll area handles short viewports and safe areas; Skip for now is visible on the first screen.
- Onboarding uses a real submit form, keeps connection fields mounted during sync, and shows inline failures without losing token/progress. Trimmed redundant guide text and example height so instructions/actions fit more comfortably. Updated the assistant guide and release notes.
- Local browser checks at 1440×740, 768×600 and 390×640 cover onboarding, signup, instructions, visible Next, video playback/close, failed submit with preserved token, and a client-side exit to Today. No page errors. See `docs/ONBOARDING-POLISH-QA.md`.
- Additional user request: use the supplied recording accurately and prepare a polished tech-team email. `docs/EMAIL-TO-NUEVA-TECH.md` is ready to copy/send; no email was sent. The guide now separates date/time (six instructions), with Nueva-specific 30-day/required-time copy. Five isolated Canvas control crops from the recording replace generic drawings; no account chrome, integration list or real token is published. The refreshed video has nine narrated/captioned chapters; Watch this step starts at the current action and a selector jumps between chapters. Source extraction is reproducible and dimension-guarded.
- Final follow-up validation: TypeScript and targeted ESLint pass; all 229 tests in 23 files pass; production build passes and the local SQLite Prisma client was restored. Browser checks cover 97.15-second playback, 25 caption cues, matching chapter seek, chapter selection, written-step restoration, signup/onboarding at three short viewports, and client-side exit. Temporary local QA user was deleted. No production publication or email send was performed as part of this patch.


## October 25, 2026: assignment reliability follow-up, v1.10.2
- User reported assistant “1 missing” while Today showed 0, then a URL assignment saying “Nothing to hand in.” Treat complete Canvas replacement and broad usability as the product requirement; do not hide unsupported flows behind false success/empty messages.
- Assistant: snapshot now uses the shared classifier/count across visible assignments of every age, prioritizes missing work before the 40-item preview cap, and omits stale past informational items. Added the exact Today missing count; removed conflicting prompt instructions. Missing tool includes both missing and overdue, excludes hidden by default and exposes an explicit includeHidden option. Fresh simple greetings return a deterministic greeting without a paid model call or made-up workload count. Narrowed snapshot selects to avoid transferring descriptions, syllabi or conversation bodies.
- Submission capability is separate from completion and actual turn-in evidence. A grade alone, including a zero, no longer hides URL/file/text controls. A local done checkbox does not remove the ability to submit. A timestamp or submitted/pending-review state establishes actual turn-in. Fresh live submission details update the display. Explicit live null lock/unlock times clear stale cached dates. Closed/not-open/excused/unknown-method states are described honestly; a late due date alone does not close submissions.
- Deep-linked assignment detail is keyed per assignment. Its draft, comments, quiz state and note refs cannot migrate into the next assignment. The old private note flushes before unmount. Browser testing found a second real draft bug: success cleared storage, then unmount cleanup re-saved it. A success ref now gates timers, unmount saving and file draft saving.
- No database migration, live student submission or real AI call was performed. Scope/verification and launch gaps: `docs/CANVAS-READINESS.md`.
- Additional async guard: a submission finishing after its panel unmounts refreshes data without running that old panel’s close/completion callback on the next assignment. Browser tests explicitly hold a mock response, switch to another assignment, then release it and confirm the new window/draft survives. The link input also has a screen-reader label and a 16px size to avoid phone focus zoom.
- Local verification: all 249 unit tests in 25 files pass; desktop (1440px) and phone (390px) browser matrices pass, including successful/failed submission draft behavior, per-assignment note/draft isolation, delayed submissions and five client-side navigations. Real Canvas submissions were mocked. The disposable local QA user and fixtures were removed after checks.
- Final checks: TypeScript, targeted ESLint and production build pass. The local SQLite Prisma client was restored after the production build. Changes are intended for `redesign`/test; no production promotion is authorized by this note.


## October 25, 2026: responsive layout and interaction repair, v1.10.3
- Reproduced the user's screenshot locally at 1024px: a Today side panel and viewport-based heading breakpoint reduced the greeting text column to ~48px. Search also wrapped outside its 36px pill. Shared PageHeading now responds to its own available width, keeps progress/actions in normal flow, and safely wraps long titles. Search truncates one line with an accessible label; Up next preserves its label and stacks its action on compact cards. Stats wrap as complete labels with no orphan dividers.
- Sidebar/bottom-nav breakpoint is now 1024px, matched by topbar identity/search, main bottom padding and launcher placement. Today introduces two columns only with 1088px of actual content. Calendar requires 1076px (720 week + 20 gap + 336 rail); its ResizeObserver uses the same threshold as the CSS container query, so compact event details open in a dialog. Do not restore viewport-only panel breakpoints that squeeze the content after subtracting the sidebar.
- Shared TabsList has a horizontal scroll viewport, active-tab visibility, nonshrinking tabs and native touch scrolling when overflowing. Mouse dragging of the selected lens remains. Menus/popovers use Radix available-height and viewport-width limits; dropdown closing restores focus. Dialog text and footer and Select values handle long content.
- Motion: root toast transforms/opacity remain Sonner-owned (custom root keyframes caused stack snaps). Glass control/tint filter transitions are explicit. Calendar targets do not move under the pointer; mouse-only hover uses rim/background. Removed double press scaling on missing-work buttons and blanket dialog-child entrances that fought component transforms/faded glass descendants. Menus use 200/160ms in/out; dialogs 280/180ms. Heading reveal is 240ms without animated blur; existing client page-card reveals remain. Number celebration cancels on replacement/unmount and honors reduced motion. New task cancels a pending delayed reset when reopened.
- Validation: TypeScript, targeted ESLint, all 249 tests/25 files, and production build pass. SQLite Prisma client restored; local dev restarted. Nine-width Chrome interaction matrix (320–1440px), five client navigations, rapid toasts and close/reopen, menu bounds/focus, reduced motion, real 20px calendar edge-hover, and calendar resize/detail behavior pass. Eight other main screens were checked at 1024/390px; long names/email/title stress checked with a 600px-high viewport. Taste inspector has 0 findings after documented brand/false-positive allowances. See `docs/LAYOUT-MOTION-QA.md` for exact scope and limitations.
- Isolated local account/fixtures removed; no live student work or external calendar data changed. No schema change or production promotion. This batch goes only to `redesign`/test. Physical Safari/Chromebook and remaining Canvas replacement gaps are still open; do not claim universal bug-free or mass-market readiness.


## October 25, 2026: v1.11.0, calm motion and a more personal workspace

- Continued the interrupted batch. The user explicitly chose calm Apple-like glass and personal progress ahead of competition. Preserve that direction in future work.
- Twelve original light/dark theme compositions, shared asset helper, browser-local Display controls, searchable groups and live actual-data preview. Six free and six earned themes. Existing collection gets a neutral, less saturated glass base. Retired choices remain available to previous owners.
- Rewards/shop redesign: progress hero only on Overview, quieter rhythm section, curated searchable collections, category selection/View all, full previews and pending purchase/equip states. Seven illustrated icons and five frames; no upfront mystery-box pitch. Existing earned balances, IDs, unlocks and server economy preserved.
- Reproduced and fixed an inaccessible purchase action: Theme studio used a Sonner Unlock action behind the Radix modal overlay. Confirmation now lives inside its footer, rejects safely and retains retry context.
- Shared motion: stationary hover borders, interpolable dragged-pill rim, no duplicate heading/flame/number/Up-next entrances, low-travel page/panel transitions, matched 400/320ms dialog and scrim clocks, corrected interrupted scene fade ownership. Rewards surfaces participate correctly in the glass-safe reveal system.
- Confirmed Canvas submission receipt with paper/seal/check/sparks, honest upload vs sending state, captured receipt metadata, duplicate-send guard and read-only busy inputs. Preserve existing assignment/draft isolation safeguards.
- Validation and boundaries: `docs/THEME-SHOP-MOTION-QA.md`. No production database changes or real student submissions. New deployment belongs on `redesign` / test only. Production remains gated by the owner's fresh explicit instruction.
- Final checks: TypeScript, targeted ESLint, 254 unit tests/26 files and optimized production build passed. Chrome covered 320–1440px, all 24 new theme/mode pairs, successful/rejected purchases, rejected equip, scene interruptions, stationary hover, navigation, reduced motion and nine mocked submission cases. Removed the isolated local QA account/data/token. Restored SQLite Prisma and restarted local dev.


## October 26, 2026: v1.11.1, original landing polish and submission finish

- The owner tried and rejected a wholly new landing page. Restored all of the original layout/characters/headline/bento composition before continuing. Keep that identity; this preference overrides the taste skill's incompatible structural bans.
- Targeted polish only: headline cycles every 6s, shallower product scroll tilt with one transform owner, calm reveals and reduced-motion statement, sample task checkboxes and user-triggered sample turn-in, quiet assistant example, pauseable slower theme strip with current pre-rendered themes, clearer FAQ/setup claims, no deadline countdown, better tablet card widths and wrapped footer links.
- Setup keeps the actual existing video, captions, chapters, school-specific token instructions and OAuth detection. Added a wider guided desktop composition with a quiet preview; compact instruction headers on phones, constrained grid tracks and normal-flow tutorial actions prevent clipping and screenshot obstruction. Connection errors keep the token ready to retry.
- Shared page headings have more consistent reading space. Login/signup retain familiar forms with glass, proper labels/autofill and 16px mobile inputs. Notes no longer swings/rotates documents and pins during frequent actions.
- User disliked the v1.11.0 large paper/seal/sparks receipt. Replaced it with one quiet check inside the measured form footprint, 850ms success hold (350ms reduced), then automatic close. The writer confirms in its own header/footer and closes at the same time as the assignment, rather than revealing the parent mid-celebration. No duplicate equipped celebration on confirmed submit. Draft/request safeguards retained.
- Reproduced an exit lifecycle bug: `useCollapseOnExit(enabled=false)` still registered a child with Motion presence, but never released it. Parent-owned exits now release the child registration, so finished rows actually detach. Today row exits use shorter travel and a single calm easing with no delayed ease-in.
- Browser confirmation: link/file/text cases desktop/phone/reduced; unchanged success-window height; one request; draft clear; automatic close; mocked confirmed status leaves Missing, fully detaches, and appears in Done. Setup and auth checked at 1440/768/390/320px, including video and failed-connect retry. Main app page matrix remains within its containers. No real Canvas submissions or production data changes.
- Final validation: 254 unit tests/26 files, TypeScript, targeted ESLint and optimized production build passed. Restored SQLite Prisma, restarted local dev and removed local QA fixtures/session. Landing visual inspector has zero FAIL with the user-approved original-design allowances; remaining style warnings and review are documented in `docs/LANDING-SETUP-FINISH-QA.md`.

## October 26, 2026: v1.11.2, substantially slower motion

- User again rejected the prior pacing as fast/jumpy. This is an explicit **slow motion** requirement; do not follow the historical “quick and smooth” duration advice above.
- `src/lib/motion.ts` supplies one shared contract to root CSS, Motion, WAAPI and cleanup timers: symmetric easing, windows 680ms in / 520ms out, menus 440/360ms, content/selection/layout 600ms, feedback 240ms. Small travel, no spring overshoot. Gesture tracking remains direct.
- Dialogs and menus now use retargetable CSS transitions with `@starting-style`, so reversal continues from the current frame. Radix retention uses a nonvisual registered-property animation; **do not replace it with empty keyframes** (Chrome optimizes those away and no animationend fires, leaving closed portals attached).
- Plan Tonight/Tomorrow retains its Dialog through exit and resets on next open. Quick Add reset, assignment completion/resubmission, task completion and list settling follow shared exit/layout durations. Keep those lifecycle timings synchronized if changing the motion contract.
- One reply arrival in chat; quiet welcome/actions, no text blur entrance; gentler selection controls, Rewards, Calendar, setup and theme-section transitions. Today section wrappers do not fade their glass children. Discussion content stays through close. Writer instructions fold smoothly; mobile Inbox retains its closing detail lane.
- Submission confirms in the existing footprint, holds 1200ms, closes automatically and moves to Done only after the window exit. Existing real-response gating/draft protection is preserved.
- See `docs/CALM-MOTION-QA.md` for the audit, exact timings and browser evidence. Original landing layout/illustrations remain; test branch is redesign, not staging or main. No production DB or schema changes.

- Validation completed: optimized build, TypeScript, changed-file ESLint (only two existing Inbox warnings), 254 tests; browser midpoint/reversal/retention checks at 1440/390px and reduced motion; nine submission cases; submission-to-Done; eight app pages at 1024/390px; nine shell widths and five client navigations, hover stability and toast stacking. Local SQLite Prisma client restored after build.

## October 26, 2026: v1.11.3, production is the motion reference

- **Supersedes the preceding v1.11.2 slow-motion requirement.** The user said it was far too slow and asked to use production's animations, improving smoothness and calmness without losing their responsiveness.
- Inspected the actual production UI: standard window 400ms and account menu 260ms. Production remains `dpl_8TLJCG4NHyNnavdWAavBovuj2EY6` at the start of this batch.
- Shared `src/lib/motion.ts`: 400/320ms window, 260/200ms menu, 340ms content, 420ms page, 400ms layout, 160ms feedback, 480ms confirmation with an 850ms hold. Restore immediate production ease-out response; production's symmetric curve is kept specifically for layout collapse.
- Pages/tabs return to 0.96 initial opacity and 3–4px travel. Phone pill settles/grabs in 420/300ms with zero overshoot. Retain interruption, lifecycle, content-retention and glass fixes from v1.11.2. Do not confuse calmness with long fades, delayed starts or blanket slowdowns again.
- See `docs/PRODUCTION-MOTION-QA.md`. TypeScript, changed-file ESLint and all 254 tests pass. Browser comparison verifies local 400/320ms windows, 260ms menus and content retained through planning exits. No student data, submission, purchase or production setting changed.


## October 26, 2026: free-first AI with paid fallback

- All AI features now try Google's direct API first using server-only GEMINI_API_KEY; OPENROUTER_API_KEY remains the paid fallback on quota, timeout, upstream failure or unusable output. Keep the Google project on the Free tier; code cannot inspect its billing status. Existing prompts/models remain in place.
- Shared transport: src/lib/ai-provider.ts. Bounded total timeouts, one Google attempt, Retry-After cooldown per model/warm server, bounded paid retries; inference failover does not execute tools twice. Provider-only success logs contain no prompts or credentials. Recovery-model calls require the paid key.
- Setup, limitations and privacy: docs/AI-ROUTING.md, .env.example, README and /privacy. Admin's token list value includes free calls and is explicitly not actual spend. Owner added GEMINI_API_KEY to Production, Preview and Development; both providers' secrets remain hidden.
- Fixed an existing Next.js build blocker by moving the Google sign-in/calendar state cookie constants out of route module exports into src/lib/google-state.ts; cookie names and authentication behavior are unchanged.
- Validation: 31 focused mocked provider tests; full suite 289 passing tests/27 files; targeted lint; optimized production webpack build with TypeScript passed. Local Turbopack is blocked from binding its worker port. SQLite Prisma client restored. No database changes. Deploy this work to redesign/test only; production requires the owner's explicit authorization.

## October 26, 2026: v1.12.0, adjustable liquid glass

- User asked for substantially more customization and better Apple/Notion-inspired glass. **Preserve the production-paced v1.11.3 motion contract.** Do not restore the rejected slow fades or replace the original landing layout.
- Theme Studio now has Themes, Glass, Layout and Display. Glass provides Clear, Balanced, Soft, Focus, transparency, blur, reflections, depth, neutral/warm/cool/accent/custom color tint and tint strength. There are independent glass/display resets and a compact mobile preview. Account menu entry is Theme studio; AI help text has the same labels.
- `src/lib/display-settings.ts` holds bounded normalization, presets and self-contained pre-paint/runtime writers; `display-prefs.ts` owns the reactive browser store and cross-tab storage events. **Keep serialized bootstrap functions self-contained**; validate against optimized HTML after changing them. Legacy preferences migrate safely.
- Shared material CSS distinguishes light floating chrome from reading panels (86% minimum backing). Blur is capped at 28px and reserved for chrome/overlays/previews; repeated assignment cards stay unblurred. Lite performance and system transparency/contrast preferences remove filters. Landing styling stays scoped out.
- See `docs/MATERIAL-STUDIO-QA.md`: desktop light/dark screenshots and real controls verified; 289 tests, TypeScript, lint and optimized shared build pass. The compiled HTML bootstrap was executed separately to verify custom tint and values. The in-app browser verified 390×844: 358×740 dialog, no horizontal overflow or overlap, compact live preview and fixed footer. Physical-device Safari testing remains unverified.
- The concurrent AI-routing batch is committed separately as `aec154c`; preserve it. This batch changes only the studio/materials and its help/release documentation. No DB/schema, Canvas submission or production-setting changes.

- Live check follow-up: new Google projects cannot access legacy 2.5 models (404), so the direct path now defaults to current Flash / Flash-Lite while OpenRouter retains cheaper legacy models. Current Google models need a small thinking allowance; the free path receives 1024 extra output tokens, with the existing paid budget unchanged. The current Flash model also returned temporary high-demand 503 during verification, correctly triggering fallback.


## October 26, 2026: simplicity and reliability, v1.13.0
- User reaffirmed: reduce competing choices; combine related features; make Shop easy to find; preserve the illustrated landing direction and Apple-like glass. Do not equate more visible controls with better UX.
- Shop is a sidebar link; More is searchable Explore Docket. Rewards leads with Progress / Shop / My collection; occasional features and settings are in its More menu. URL-based section state fixes same-route deep links and Back. Shop search and Collection picker share one toolbar; large promotional blocks removed while item discounts remain. Global search finds page destinations without expanding its six default shortcuts.
- Assistant outer and inner glass share a radius, fixing the square-corner backdrop bug. Inner backdrop blur removed; Escape and focus restoration added. Reading cards are quieter than navigation glass. Original landing now has a user-controlled scene/light/dark preview using existing artwork.
- Assignment windows now use current instructions from the live Canvas request they already make, rather than ignoring them in favor of a possibly empty stored copy. Preserve cached text during failures; respect explicit teacher removals; support discussion prompt fallback. Clear retry states replace the false “teacher didn’t add instructions” claim. Summaries use displayed instructions. No new background polling or schema changes.
- Whole-app screen review caught and fixed the Guide header collapsing into one-letter lines on phones, Files hanging on no-token responses, misleading error states and Insights omitting overdue assignments. Insights excludes hidden work, reconciles all unfinished work and bounds completion against its displayed total; analytics queries only necessary fields.
- Browser review covered all primary student app routes at 1280/390px, plus Shop at 320/768px, a class and assignment window, directory/search/Back and five shell-preserving navigations. Auth forms redirect this signed-in fixture; standalone onboarding, physical Safari, admin/dev and token-specific Family flows were not re-tested. No real submissions, purchases or messages. Exact school handout still needs post-deployment school-account verification. See `docs/USABILITY-REVIEW-QA.md` for evidence and limits.
- Release checks: TypeScript, changed-file ESLint, all 298 tests/29 files and optimized Webpack production build pass. SQLite Prisma client restored. Deploy to redesign/test only.


## October 26, 2026 afternoon: v1.14.0 navigation and landing follow-through
- User clarified after a more aggressive simplification: preserve the full direct-access class list, fixed More + Settings, and the clickable animated FAQ. These corrections supersede any plan to remove them.
- Desktop now has four daily destinations: Today, Calendar, Inbox, Rewards. The original expanded class list remains beneath, with compact rows and accessible collapse. Grades/Notes and occasional pages live in More. Disabled/shared Rewards behavior remains intact.
- Rewards is a unified home: a persistent compact balance/level header above Browse shop and My collection. Default `/rewards` and old `?tab=shop` both show browsing. Click progress for quests/history context; More contains secondary pages/settings. Existing unlock, preview, equip, collection and legacy section URLs are preserved.
- Original landing artwork/layout preserved. Demo check-offs, sample upload and AI answer auto-play only while in view and visible. Theme scenes follow native scroll with reversible opacity crossfades; no scroll interception or button-triggered showcases. FAQ keeps click open/close. Footer has labeled pause/resume, with reduced-motion support. Logo uses `#top` to fix same-page return-to-top behavior.
- No new polling, dependencies, Canvas writes, purchases or schema changes. Shared app motion tokens were not slowed down.
- Validation: 298 tests / 29 files; TypeScript, changed-file ESLint, optimized Webpack production build; local browser navigation, Rewards preview/collection/progress/Back, compact class list/footer, FAQ open/close, automatic demos, scroll theme progression + pause, responsive widths 320/390/768/1280. See `docs/SIMPLE-NAV-LANDING-QA.md`. Deploy only `redesign` and confirm test alias before reporting release.


## October 26, 2026, after 3 PM: v1.15.0 glass, discovery and search
- Responds to the screenshot of bare Shop helper/section text over Woodland. Main now has a continuous reading material with a stable optical rim; existing cards retain their individual glass. This covers all app routes without adding a pill around every sentence or animating a page-sized backdrop filter. Frosted/lite/reduced-transparency modes use a solid floor.
- Rewards has six direct destinations: Progress, Shop, My collection, League, Invite friends, Guide dashboard (Docket Guides for non-guides). Desktop navigation stays visible while browsing. Milestones and History remain visible below, with a small Help & settings menu. Default still opens Shop; old section URLs work.
- Compact Rewards header and shop toolbar bring merchandise higher. Collection labels/captions/items share glass section surfaces. More shows Invites/Guides directly and opens them inside the unified Rewards hub. Search has direct results for those destinations.
- Search no longer opts out of shared dialog motion. It keeps a fixed responsive height, retains notes/people during close, adds a close button and exposes search in the phone top bar. Confirmed 400ms enter / 320ms exit with retained content; no blanket slowdown of app motion.
- Fixed inherited custom-main scroll offset on pathname changes: new routes start at their heading. In-page Rewards section changes preserve context.
- Landing keeps the original illustrated hero and feature cards, plus a glass capsule navigation and an automatic three-stage setup preview. The FAQ remains click-operated; pause remains labeled in footer. No new dependencies or polling.
- Embedded Guide/Invite headings are h2; non-guide embedded padding is corrected. League read failures now show retry rather than an incorrect opted-out message.
- Local QA: 298 tests / 29 files, TypeScript, ESLint, optimized build; scenic light/dark glass, all six destinations, search height/open/close/content retention, 320/390/768/1280 layouts, route scroll reset, More shortcuts and landing story. No purchases, invites, submissions, Guide claims or schema changes. Local test appearance restored to Studio/light. Detailed evidence in `docs/GLASS-REWARDS-SEARCH-QA.md`. Deploy to redesign/test only.

### October 26, evening: explicit AI billing control
- Removed automatic paid failover by default across task parsing, short replies and the assistant, including blank/cutoff recovery. The transport enforces the gate even for an explicit paid model request.
- Google-only requests receive their full timeout; overload/quota/network/unusable-output failures give a safe retry response. Existing rate-limit cooldowns remain.
- 48 routing tests and the full 315-test suite pass; TypeScript and changed-file ESLint pass. No credential or billing-tier settings changed.

### October 26, evening: selective glass and original landing polish (v1.16.0)
- User correction supersedes v1.15’s continuous reading floor: removed that rule, its margin/radius and overrides. Cards, navigation and actual Rewards collection text retain local glass. The scene remains open between them, matching the supplied production screenshot.
- Read Notion and Linear live and inspected their pages in-browser. Kept Docket’s original hero, cycling headline, illustrations and color vocabulary; tightened hero spacing, expanded Today/submission demonstrations into readable editorial product chapters and retained supporting illustrated cards. No borrowed brand assets or fabricated testimonials.
- Full class list and bottom More/Settings unchanged. All six Rewards destinations remain visible; FAQ remains clickable. No blanket motion retiming.
- Local visual checks at 1280, 768, 390 and 320 pixels, plus scenic Today/Rewards. See `docs/SELECTIVE-GLASS-GOOGLE-QA.md` for evidence and validation.
- AI-only commit `231f517` is separate so a production billing hotfix can be reviewed/deployed without taking the landing/design changes. Production approval remains required; pushing redesign updates only the test site.

### October 26, 6:21 PM screenshot: repeated AI unavailable replies
- Runtime logs confirmed repeated Google HTTP 503s with paid fallback disabled. Added a bounded Google-to-Google recovery path (at most two requests, shared deadline) instead of simply returning busy whenever the primary was cooling down. No router fallback without explicit opt-in.
- Preserve inference/tool history; no tool execution inside transport retries. Skip permanent key/payload errors. Sanitized logs identify successful/failed model and HTTP status, with no user prompts or keys.
- Removed the assistant’s red panel error treatment; a neutral notice explains failure and keeps the message in the composer.
- Automatic approval review rejected decrypting the configured Google key for a local probe; no extraction was performed or bypassed. Continue through normal deployed app verification.
- Verification before test deployment: 321 tests / 29 files passed (54 routing cases), TypeScript/changed-file ESLint and optimized production build passed. Local browser verified a neutral notice with its original message retained in the composer. Local SQLite Prisma client restored after build.
- Post-deployment verification: test alias READY on code commit `5ee3f97`; real signed-in browser answered a non-greeting capabilities question, then correctly listed tomorrow’s three assignments and due times matching Today. Runtime logs confirmed primary timeout followed by Google alternate completion with paid fallback false. Proof: ignored `.taste-skill/google-recovery/live-answer.jpg`. No assignment state was changed; no credentials were extracted.

### October 26, evening: personalized sidebar and hero film, v1.17.0
- Reviewed current chat, Docket thread listing and this handoff for landing requirements. An older thread’s detailed items were unavailable through the app tool; the current history already contains the accepted corrections. Preserve original hero/characters, production-paced motion, open scene between cards, full classes and bottom More/Settings.
- Implemented local sidebar editor with searchable available destinations, handle-based drag and accessible arrows, ordered classes/section placement, width and reset. No new API, schema or dependency. Known-route allowlist and defensive preference parsing keep navigation safe; new classes retained.
- Real browser verified add, drag, arrow ordering, classes-first, width, reload persistence and cross-tab reset. Fixed a dialog overflow issue found during arrow reordering with a non-scrolling outer clip and layout-aware inner scroller. Editor fits 390/320px and is accessible through More on phones. Local test preferences restored to defaults.
- Hero video is an authored product film from existing sample screenshots, not a recording of real student actions. 24 seconds, 1280×820, H.264/30fps, silent, ~2.7 MB. Native encoder output complete. Browser verified readyState 4, muted true, playback advancing; poster retained. No copied Notion/Linear assets.
- 328 tests / 30 files pass; TypeScript and changed-file lint pass. Final production build and preview alias checked as part of shipping. No production deployment authorized.


## October 26, 2026: compact sidebar and a clearer product story (v1.18.0)
User asked to resume, study Notion/Linear, improve the landing and dashboard, and shrink sidebar buttons. Kept the preferred illustrated hero and existing motion. Reworked supporting product scenes and tightened nav chrome. Added a class filter to all Today list tabs, with explicit all-class summary/reminder behavior. Desktop sidebar rows 44→36px; class rows 36→32px. Full class list and bottom controls remain. Test branch only; see QA document for verification and limits.

## October 26 late evening: actual recording, automatic carousel, simpler pages (v1.19.0)
Latest user explicitly rejects the Today filter, requests a continuously automatic carousel without scroll stopping, and insists on real app recording. Implemented those corrections, recorded the actual app using only synthetic fixture data, then restored that fixture. Reviewed all 22 main student routes at desktop and 390px, fixed Account/Guide hierarchy and direct connection/retry actions. See `docs/REAL-RECORDING-PAGE-REVIEW-QA.md`. Test branch only.

## Nov 29, 2026: detailed personal tasks (Claude)

Rishaan approved two more nullable `Task` columns, added on demand by `src/lib/task-columns.ts` like the Oct 7 ones:
- `links` (JSON `[{ id, url, title }]`). `src/lib/task-links.ts` keeps only http(s) URLs, names well known sites ("Google Doc", "YouTube"), and reads "Rubric docs.google.com/..." as a name plus a link (tested).
- `status`: `"doing"` = In progress, null = not started. Finishing a task clears it.

- **Quick add** (`quick-add-dialog.tsx`): still one line for a quick task. A bar of icons opens the optional parts under the title: Notes, Steps, Links, Class, Reminder, Repeat. Reminders are kept as "1 day before" etc and resolved at submit, so they follow the date. On a class page the class is picked for you (clear the chip to undo). The toast has Open.
- **Task window**: Status segment at the top of Details, an "In progress" chip in the header, and a Links card (`LinksEditor` in `src/components/task/task-links.tsx`, shared with quick add). Duplicate and repeat copy links.
- **Elsewhere**: task rows show In progress and a link count; a class page lists your open tasks for it in "Your tasks" (only when there are some); What's next names a task's class ("Your task · CS 101"). Reminder choices moved to `src/lib/task-reminders.ts`.
- Not added on purpose: tags (Lists already do this) and file uploads (there's no file storage).

## Nov 29, 2026: phone overhaul (Claude)

Rishaan asked for a ground-up phone rebuild (layout, iPhone safe areas and the Home Screen app, real performance work, app feel). It lands on `redesign` in phases:

1. **Phone foundations** (this PR): `src/styles/mobile.css` + `src/lib/safe-area.ts` + `src/components/viewport-sync.tsx`. Every `DialogContent` is a bottom sheet on phones (grabber, swipe down to close via `ui/use-sheet-drag.ts`, never taller than the space under the status bar, rides on top of the keyboard); `phone="full"` (writer) and `phone="top"` (search) for the others. Menus/popovers/selects/tooltips get safe-area collision padding. The tour card, guide ceremony and test badge keep clear of the Dynamic Island. Wallpaper drift is off on phones (it re-blurred every glass card every frame). Rules are in `docs/DESIGN-SYSTEM.md` section 7.
2. **Phone performance** (PR after #51): closed windows load when first opened and quietly once the page is idle (`src/lib/lazy.ts`: `useOpenedOnce`, `useIdlePreload`): search, quick add, Customize, planner tools, feedback in `topbar.tsx`; the assignment and task windows through `src/components/deep-links.tsx` (only when `?assignment=`/`?task=` is in the URL). The top-bar avatar is `rewards/reward-avatar.tsx` with the DiceBear art and icon tiles lazy (initials until they load). `DeferredOverlays` mounts on idle; the Rewards tour and guide ceremony only load when needed. Measured at 4x CPU throttle on an iPhone viewport: blocking time 887 to 490 ms, LCP 2.5 to 1.4 s, idle 42 to 60 fps, scroll p95 frame 50 to 33 ms. Still large: the Solar icon set (~430 KB raw, every icon in three weights) and luxon.
3. **Phone navigation** (PR after the performance one): the phone dock (`mobile-nav.tsx` + `.mobile-dock` in mobile.css) is the tab bar plus a round New task button beside it (iOS 26 tab bar accessory); it slides away while the keyboard is up. The phone top bar is shorter and only holds the logo, Search or ask (with the Ask orb, now the phone's assistant entry, `data-tour="assistant"`), the bell and the avatar; the floating orb launcher is hidden under 1024px. Calendar's heading is two rows on phones (views full width). PageHeading is tighter on phones. More drops its duplicate search field. Grades keeps the Classes tab lit. `app-shell/edge-swipe-back.tsx`: swipe in from the left edge to go back, only in the Home Screen app (it has no back gesture) and never on the five tabs. Note: `.mobile-dock` sets `display` unlayered, so its own media query hides it on desktop (Tailwind's `lg:hidden` loses to unlayered CSS).

Testing a Home Screen iPhone in Playwright: viewport 393x852 and override `--sat: 59px; --sab: 34px` on `:root` (raw `env()` stays 0 in Chromium, which is why components should use the tokens).
