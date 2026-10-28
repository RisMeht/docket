# Hover fix, Rewards and Customize structure, new hero film (v1.22.0)

## Hover glitch: what the Oct 27 10.59.23 AM recording showed

Frame-by-frame at 0.1s (production, docketplanner.me):

1. **Sidebar.** Clicking a row removed its hover fill in one frame, and a single shared glass pill then glided to it from the old row, about 300ms late and sometimes past several other rows (14.4s, 20.8s). For a few frames the clicked row was empty, then the pill slid across neighbouring labels.
2. **Rewards destinations.** Hover fades were slow in both directions, so two or three tiles stayed lit behind the pointer (2.2s: pointer on League, Invite friends and Guide dashboard lit).

Brightness filters were not the main cause this time.

## Fix

- Each sidebar row (`.nav-row`, globals.css `@layer components`) owns its selected fill and crossfades it in place, as Notion and Linear do. `PillGroup` was replaced by `NavGroup`, which only keeps the selected row scrolled into view.
- Hover: `.hover-surface` / `.nav-row` fade in over 70ms after a 20ms intent delay and fade out over 120ms. Everything stays inside `@layer components`, so `absolute`/`fixed`/`sticky` utilities still win.

## Rewards

One header card holds what Rewards is (XP raises your level, gems buy things), the gem balance (opens Shop), help and settings icons, level progress (opens Progress) and the six destinations. Milestones and History are views inside Progress, and Progress stays highlighted while they're open. Deep links `?tab=badges|history|league|…` and Back still work. The off-topic "Background & glass" shortcut was removed from the shop filter bar.

## Shop clarity (after review)

User feedback: the Shop was confusing, showed only some of each collection, and was hard to read.
- The collection dropdown is replaced by visible chips (Everything, Profile icons 28, Frames 21, …). Each chip shows the complete collection.
- In Everything view each collection shows one row of four, with **See all N** at the right of its header. The old "View all" pill sat above the items.
- The filter switch reads All / Can unlock now / Owned.
- Tiles: 2/3/4 columns. Clicking the picture or the name opens the preview. The price sits beside the name, or "Owned" if you have it. Descriptions get two lines.
- Buttons: "Unlock", "Need 20 more gems" (was "20 more 💎 120"), "Equip", "Equipped", "Level 3".
- Verified: the Frames chip shows all 21 tiles, Owned shows the empty state when nothing is owned, and there's no overflow at 390.

## Round 2 (all-pages pass, started)

- **Audit:** all 21 main routes captured at 1440 and 390 on the QA account. None overflow horizontally. Findings: inconsistent widths (Files, Activity and Office hours were 760px), repetitive Grades cards, an empty Inbox reading pane, and a Shop that hid items.
- **Glass:** the default is now clear liquid glass. Reading panels use a 62% fill with `blur(var(--material-blur)*.85) saturate(1.7)` and a brighter rim. They used to have an 86% white fill and no blur. Lite performance mode and frosted panels are unchanged. Saved custom settings are untouched. The presets are Clear, Liquid glass (default), Soft and Focus. Checked on Lagoon (light) and Metropolis (dark).
- **Shop (after the user pointed to Duolingo, Gimkit and Wayground):** every collection shows all of its items, so there's no "See all". Chips jump to a section, a one-line explanation sits at the top, and each tile shows its price.
- **Grades:** classes with nothing graded share one "No grades posted yet" list linking to each class. A single graded class uses the full width.
- **Inbox:** the empty reading pane shows the unread count and a "Read the newest" button. It doesn't auto-open a message, because opening one marks it read.
- **Widths:** Files, Recent activity and Office hours use the shared 1080px column.
- **Still to do:** class pages, assignment window, Calendar (late-evening deadlines sit below the visible hours), Notes, Search, the assistant, Settings, More, onboarding, Invite and Guides.

## Round 3 (glass leftovers, transition, Shop sidebar)

- **White leftovers:** the selected row (`.nav-row::after`), sliding pills (`.segment-pill`, `.tab-indicator`), the Shop's All/Owned switch (new `.glass-pill`), and shop tiles and stages were solid `--surface`/`--background` fills. They're now translucent with a bright rim, in both themes.
- **Glass during page switches:** an optimized-build screencast on a fast Mac showed cards arriving already blurred. The user's recording didn't come through, so the cause isn't confirmed. Likely cause on slower GPUs: each card slid 4px as it entered, so its blur was recomputed every frame, and Rewards nested blurred glass inside blurred glass. Now glass blocks only fade (`reveal.ts`), and glass inside glass never adds a second blur.
- **Shop sidebar (Wayground):** on desktop, a sticky Collections list sits beside the items with counts, highlights the section on screen, and jumps when clicked. Phones keep the chips. `.reward-glass` is unlayered and sets `position: relative`, so the sticky position is applied inline.

## Round 4 (from the user's 8.30 and 8.38 PM recordings)

- **Glass "loading in" on tab switches, confirmed:** frame by frame, the My collection cards showed sharp, unblurred trees for about 300ms after each Rewards tab switch, then snapped to blur. The cause was the tab-content `motion.div` fading from 0.96 to 1. A wrapper below full opacity turns off every child's backdrop blur (the old handoff lesson), and `AnimatePresence mode="wait"` also left a blank gap between tabs. Now it uses `ContentTransition`, so each card fades in on its own. Re-recorded on the optimized build: cards are blurred from their first frame and there's no blank gap.
- **Selectors:** `.nav-row::after`, `.glass-pill`, `.tab-indicator` and `.segment-pill` share one lens (`--lens-fill`, `--lens-shadow`, `--lens-filter`, defined last in globals.css): almost no fill, a bright inner rim, a faint dark outline and a slight backdrop saturation. Light mode dims the backdrop slightly (brightness .975), because boosting contrast turned a pill on a white card into a white chip. Checked with 2× crops in light and dark.

## Round 5 (remaining pages and motion)

- **Calendar:** when today is shown, it opens scrolled to now (it used to open at the week's earliest event, an empty morning at 7 PM). Phones start on Day view until the student picks one, using a hydration-safe media query.
- **Assignment window:** the course code chip is hidden when it only repeats the start of the name ("Englis English 11" → "• English 11").
- **Reviewed and left as is:** class page, Search (⌘K), the assistant panel and onboarding (redirects once finished), on desktop and phone.
- **Motion (user request):** page switches now cascade from 35% opacity, 40ms apart by row (max 5 steps), and non-glass blocks rise 10px. Tab content uses 50% opacity and 30ms steps. Dialogs grow from scale .96 and close to .97, with exits at 260ms (was 320). Reduced motion only fades. **Don't animate `translate` on `.dialog-surface`:** Tailwind v4 centers dialogs with it (a recording caught a dialog stuck lower right). Recorded on the optimized build: glass stays blurred through the cascade and the dialog opens centered.

## Round 6 (interaction, motion, AI and search batch)

Inputs: user recordings 9.13.23 PM (row hover) and 9.14.40 PM (page switch and slider), plus screenshots of Ask Docket.

- **Slider tint pop (9.14.40, 2.43–2.64s):** "Next week" pill was invisible, then faint, then right. Cause: the lens had a `backdrop-filter`, and while the tab bar fades in during a page or tab entrance it's a backdrop root, so the pill sampled the bar and then re-sampled the page when the fade ended. Fix: no backdrop-filter on `.nav-row::after`, `.glass-pill`, `.tab-indicator` or `.segment-pill`; the lens look is fill, rim and highlight only. The old `box-shadow 280ms` transition is gone. The pill transition rule isn't `!important`, because `use-drag-select` sets an inline transition without transform while dragging. Verified on the optimized build: the pill is present from the bar's first frame with no second pop. Drag tracks the pointer within 0–1px (one 12px snap at an option edge) and settled on the target.
- **Row hover lag (9.13.23, 2.1–2.5s):** the highlighted row trailed the pointer near row edges. Cause: assignment rows and 138 other `hover:bg-overlay-hover` uses had their own 200–300ms background fades, so neighbours overlapped. Fix: rows use `.hover-surface`, and a shared rule gives every `hover:bg-overlay-hover` element 60ms in and 110ms out. Verified with a per-frame sample of a fast pointer sweep in a visible window: at most one row lit on any frame.
- **Page transitions:** 470ms (was 420, about +12%) with 45ms cascade steps. Only page entrances use `MOTION.page`.
- **Assistant knowledge:** `open_page` didn't know Shop, Collection, Progress, Milestones, History, League, Invite, Guides, Classes, Files, Activity, Office hours, More, Updates or the Customize sections. That's why it answered "Docket doesn't have a shop page". All were added, plus an explicit rule that Docket has a Shop, with synonyms. New guidance: never write shortcuts or invented links (the broken "(or use to go to…)" text), and keep short answers short.
- **Clickable actions:** new `offer_actions` tool (in `TOOL_NAMES`). The server validates each button by calling the real `open_page` / `open_item` handlers, which only check ownership and resolve a path. Tasks get a resolved due date. The response carries `suggestions`, rendered by `AgentSuggestions` in the assistant panel and Ask Docket: navigation buttons open and close the palette, the task button shows pending, "Task added" or an error, and can't run twice.
- **Formatting:** markdown tables are now parsed (`chat-parse.ts`, unit-tested) and rendered with horizontal scroll.
- **Search:** pages carry keywords (store and buy → Shop; background, theme and dark mode → Customize; sidebar order → Customize › Sidebar; late work → Missing). Customize sections are results that open the right section. Verified: store, background (Enter opens Customize), late work, gatsby and sidebar order.
- **Not verified, and why:** live model answers and latency. Local dev has no AI key ("AI isn't configured for this deployment yet"). I didn't pull production secrets or create an account in the shared test database. The client side was checked with a stubbed reply in the same response shape. No before/after speed measurements were possible, so no speed claim is made. Streaming isn't implemented (replies arrive whole).

## Round 7 (remaining pages)

- **Invite friends:** the solid `#1d5fb8` banner is now `reward-glass` with an accent radial wash. Copy is `glass-tint`, Share is `glass-control`, and the Text, Email, QR and Code chips use the overlay fill with the shared hover layer. Fixed a conflicting `text-accent text-white` on friend avatars.
- **Guides (standalone):** uses the shared 1080px column (was max-w-2xl).
- **Notes:** the editor footer's chip row, which had its own gliding solid pill (the pattern behind the old sidebar glitch), is now one glass `select` showing the class's color dot.
- **Settings:** the header actions stay on one line on phones ("Customize" · "Canvas"; full labels from sm). The Canvas button's `hover:brightness` filter is replaced by `.hover-surface`, since filters on glass are the documented flash cause.
- **More:** reviewed, no change.
- **Verified:** desktop 1440 and phone 390 captures of Settings, Notes, Invite, Guides and More. Typecheck, lint and 349 tests pass.

## Round 8 (sliding selectors back, broken animations)

- **User report:** sliding selectors and the star animation "broke".
- **Hover rule removed:** the global `[class*="hover:bg-overlay-hover"]` rule from Round 6 replaced each element's `transition-property` list. It left out `scale`, `translate`, `rotate` and `filter`, so scale-based effects stopped animating. Assignment rows keep `.hover-surface`, which fixed the recorded row lag on its own.
- **Sliding selection is back:** a shared `SlidingPill` (`src/components/motion/sliding-pill.tsx`) glides to the `[aria-current]` item in the sidebar groups, Rewards destinations, Customize sections and Shop collections. Rows inside a `.pill-host` drop their in-place fill.
  - What caused the old glitch, and how it's handled now:
    - The old pill had a backdrop blur that re-sampled while moving; the lens has none.
    - The clicked row lost its hover fill; rows now keep their own hover layer.
    - It slid slowly; it now takes 240ms with a fast start and soft stop.
  - **ResizeObserver bug:** its first callback fires on attach and was cancelling every slide. Only real size changes now re-place instantly.
  - **Measured on the optimized build, per frame:** Today→Rewards starts moving within 22ms and lands in about 200ms. Calendar going upward is the same.
- **Light lens:** gains a 6% foreground body so it stays visible on near-white cards (Rewards header).
- **Star toggle:** recorded star and unstar; the framer-motion pop plays.

## Round 9 (star and moving views, from the user's Oct 28 1.04 AM recording)

- **Moving views (recording at 1.51s):** starring made the Starred card appear at its final spot on top of the still-centered main column. The main column only slid aside at 1.61–1.68s, so they overlapped for about 0.1s, and unstarring did the reverse. Fix: the side column's glass cards fade in 120ms after the main column starts moving (`.side-enter`; opacity on each card keeps its own blur), and on exit the column fades and leaves in 160ms. Measured per frame on the optimized build: the card stays at 0 until the main column is about 90% across, and on unstar it's mostly gone before the column moves back.
- **Star pop:** the toggle scaled from 0.97 to 1 with a 2° turn, so it was effectively invisible. It also re-created its icon element on every toggle. It now animates the same element with `useAnimate` only when the value changes: star 0.55 → 1.2 → 0.96 → 1 with a small rotation over 0.5s, unstar 0.82 → 1 over 0.22s. Reduced motion skips both. Verified frame by frame.
- **Hover after a toggle:** kept on the main row through star and unstar (checked with `:hover`). An earlier apparent loss was my test clicking the Starred card's copy of the row, which appears first in the page.

## Round 10 (landing sections below the hero)

- **Fresh product stills:** the Today and Calendar images still showed the pre-glass design (blue accent), and Calendar showed an empty morning. They were re-captured at 2× from the current app on the synthetic film account (Lagoon): `today-glass.jpg` (1520×1330) and `calendar-week.jpg` (2280×1300, week view from 2 PM with this week's deadlines and finished items checked). The new file names are deliberate, because Next's image optimizer and CDNs cache by URL, so overwriting the old names kept serving stale images. `film-seed.ts` adds six afternoon and evening assignments so the week reads as real.
- **New section, "Canvas, covered" (`#canvas`, after the features):** six pastel tiles in the existing feature-card language (turn it in, quizzes, discussions, teachers, grades, materials) and an honest footnote that New Quizzes, lockdown quizzes and outside tools still run in Canvas. Compact rows on phones (1,810 → 1,245px tall). Linked from the top nav.
- **Kept:** illustrated hero, cycling headline, colorful feature cards, automatic theme carousel, clickable FAQ, footer pause control.
- **Verified:** full-page captures at 1440 and 390; no horizontal overflow or page errors at 320, 390, 768, 1024 and 1440; typecheck, lint and 349 tests.

## Customize Docket

Sections are grouped by what a change affects: **Everywhere** (Background, Glass, Text & spacing) and **Pages** (Today, Sidebar). Each section's header says its scope. The glass sliders sit behind **Fine-tune**, which starts open only if your settings don't match a preset. Contextual entry points still open the right section, and closing hands focus back to the control that opened it.

## Hero film

`public/landing/docket-workflow*.mp4` comes from the optimized local build (`NEXT_DIST_DIR=.next-build`), driven by `scripts/landing-shots/record-film.mjs` and encoded by `encode-film.swift`.

- Source: Chrome's own compositor frames via the DevTools screencast, at device pixels (2880×1800), about 60 fps. Each 30 fps output frame is the newest real frame: no blending, no redrawing, no upscaling.
- macOS screen recording isn't available to this session (`screencapture` is denied by TCC, even outside the sandbox). That's why it uses the compositor feed instead of native window capture.
- An in-page pointer follows the scripted mouse.
- Story (30.4s, loops back to the opening Today frame): Today → open "Gatsby Chapter 9 Response" → instructions → **Write your answer** → type beside the instructions → close (the draft saves; nothing is turned in) → Calendar, pointing at the deadline → Today.
- Data: `scripts/landing-shots/film-seed.ts` gives the local QA account a synthetic week. Its Canvas connection is extension-type with no token, so nothing contacts Canvas. Re-run the seed after recording to clear the typed draft and private notes.
- Files: desktop 2880×1800 (9.9 MB), phone 1440×900 (4.7 MB), and a poster that is the film's first frame.

## Film revision (same day, after review)

User feedback: the pointer jumped on every click, and the film felt slow.
- **Jump:** the press effect used `scale` on the same element positioned with `transform`. Individual `scale` applies before `transform`, so the whole offset shrank toward the top-left on each press. Now the position uses `translate` on the wrapper and the press scales only the arrow, anchored at its tip.
- **Pacing:** measured the live notion.com hero: an 11s, 3840×2400 loop that never leaves one board, with a small action about every second. linear.app has no video, just a sharp static product render. The film is now 13.3s on one screen, Today: star "Reconstruction DBQ Outline" (it joins Starred) → Next week → This week → unstar → back to the start. The first and last frames match. Glides take 380–620ms. Files are 3.7 MB desktop and 1.8 MB phone.

## Verified (visible headed Chrome, optimized build, Oct 27)

- Landing: desktop plays `docket-workflow.mp4` at 2880×1800, time advances and it loops. Phone (390) plays the compact file. Reduced motion shows the poster only, with a "Reduced motion" label. No page errors after fixing a React #418 hydration mismatch in `landing-motion.tsx`.
- Sidebar: 7 clicks with no full reload (`window.__marker` survived). The selected row reaches full opacity 158ms after a click, never more than 2 rows are lit (the crossfade), and there are no empty frames.
- Rewards pointer sweep: only the tile under the pointer stays lit. `?tab=history` lights Progress → History, and Back after League returns to History.
- Customize: the sidebar pencil and Today's customize button both open the dialog, Escape closes it, and focus returns to the opener. Dark mode persisted across reload.
- No horizontal overflow on Today, Rewards or Calendar at 320, 390, 768 or 1440.
- TypeScript, lint (changed files), 347 tests and the production build pass.

## Not done in this pass

- A full visual review of every route and overlay (Inbox, class pages, Grades, Notes, Search, the assistant, Settings, onboarding) at all widths. Only Today, Rewards, Calendar, Customize and the landing hero were reviewed.
- The Canvas parity audit against `docs/CANVAS-READINESS.md`. No changes to submission or sync logic.
- Landing page sections below the hero were not restructured.
- The course badge in the assignment window truncates when the course code is long and equals the course name ("Englis English 11").
