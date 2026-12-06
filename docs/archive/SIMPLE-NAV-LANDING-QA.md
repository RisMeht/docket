# Navigation, unified Rewards and landing motion QA

Date: October 26, 2026. Release: 1.14.0. Target: `redesign` / `test.docketplanner.me`.

## User corrections implemented

| Before | After | Why |
| --- | --- | --- |
| Separate Rewards and Shop links, Grades and Notes alongside daily pages | Four daily sidebar links, with Grades/Notes in searchable More | Fewer primary choices |
| Proposed removal of the class list and Settings footer | Full expanded class list, compact direct links, More and Settings pinned below | Explicit user correction; preserve one-click class access |
| Progress first, then another page to find shop | One Rewards home with persistent level/balance and Browse shop / My collection | Make the purpose and next step immediately visible |
| Landing demo actions require clicks | In-view automatic demos; native-scroll theme crossfades | Explain the product without controls to discover |
| Proposed static FAQ / unexplained pause icon | Clickable animated FAQ; labeled footer Pause animations | Restore liked behavior and clarify accessibility control |

## Automated validation

- 298 tests passed across 29 files.
- `npx tsc --noEmit` passed.
- ESLint on changed TypeScript/TSX files passed.
- Optimized Webpack build passed with production Prisma schema generation; local SQLite client restored afterward.
- `git diff --check` passed.

## Browser validation

Local signed-in fixture workspace; no real submission, purchase or account change.

- Direct class, Calendar, Inbox, Today and Settings navigation works; no captured browser warnings/errors. Compact class list includes all six fixture classes; More and Settings remain fixed below its scroll area.
- Collapse removes class links from tab order; expand restores them.
- Rewards default opens Browse shop; My collection and progress strip work. Browser Back returns from collection to browsing. Preview Folio opens the correct description, price and balance; close works without purchasing.
- Mobile Rewards at 320 and 390px has no horizontal overflow; controls wrap and content stays readable.
- Landing at 320, 390 and 768px has no document-width overflow. Desktop uses the existing illustrated hero/bento composition. Smallest phone headline and CTA fit.
- FAQ click expands the selected answer and closes the former answer; clicking again closes it. Existing 400ms height/opacity transitions retained, with explicit region relationships.
- Landing check-offs and sample submission reached completed/confirmed states without clicking them.
- Theme preview progressed from Paper toward Coast, then Cedar while scrolling; sticky frame stays under navigation. Footer pause froze the Cedar opacities while scrolling back; Resume restores motion.
- Pause control is absent from header and has visible Pause/Resume text in footer.
- Logo returns to `#top` after viewing lower sections.

## Motion and limits

Explanatory motion uses the shared ease-out curve and small transform/opacity changes; timers rest offscreen or when the document is hidden. Theme crossfades use motion values, not per-frame React state. Static material cards avoid stacked backdrop filters. Reduced-motion users get static examples and no sticky theme story. Existing interactive app motion tokens are unchanged.

Responsive emulation is not physical-device or screen-reader certification. Smoothness on older phones and Safari still merits real-device testing. This release does not resolve the remaining Canvas limitations in CANVAS-READINESS.md and does not claim complete mass-market readiness.

Screenshots: `.taste-skill/simple-shots/rewards-desktop.jpg`, `rewards-phone.jpg`, `landing-phone.jpg` (ignored local QA artifacts).
