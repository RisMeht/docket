# Glitch list (overnight polish, Dec 14–15 2026, branch `web/polish-all`)

Every flash, jump, choppy animation, long task or slow response found while
recording the main flows, what caused it and what fixed it. Tools:
`scripts/perf/flashcheck.mjs` (CDP screencast, every painted frame, flags
flashes / blank frames / one-frame jumps), `scripts/perf/paired.mjs` (LCP, CLS,
"jumps" before vs after, back to back), Playwright WebKit, contact sheets
(`scripts/perf/sheet.mjs`).

## Fixed

| # | Where | What a student saw | Cause | Fix (version) |
|---|---|---|---|---|
| 1 | Today, launch | A banner appeared, then a different one swapped in | Several banners rendered on the server, the client dropped some after hydration | One banner at a time, chosen in render in rank order; the rest in a "N more" row that is already in the first paint (3.20.0) |
| 2 | Scanner review | Review screen slid in from page 1 instead of the page just taken | Carousel index reset on mount | Opens on the current page (3.19.0) |
| 3 | Scanner | Camera controls bars visible over the review screen | Two layers both shown during the hand-off | Controls hidden while reviewing (3.19.0) |
| 4 | Scanner | Black/white flash and the preview shrinking when switching filters or torch | Camera stream restarted, a second worker spun up | One camera stream, one worker (3.19.0) |
| 5 | Phone tab bar | Tab bar hid on scroll and popped back, page content jumped under it | Hide-on-scroll | Tab bar always there, hidden only under sheets/scanner (3.20.0) |
| 6 | Phone launch | Black screen, then the login page or Today | No startup images for most iPhones; network round trip before first paint | Launch screens for every iPhone/iPad (light + dark), cached Today served by the service worker (3.20.0) |
| 7 | Assignment window | Header never shrank / content showed through the bar | Observer attached before the content mounted; transparent bar | Compact glass bar with title + status pill (3.21.0) |
| 8 | Assignment window, phone, slow | Side panel pushed down when the instructions arrived; header icons shifted when the share button loaded (CLS 0.079) | 3-line loading state replaced by the full text; share button rendered only after its data | Loading state holds a description's room on phones; share slot kept while loading. CLS 0.000 (3.22.0) |
| 9 | Report a glitch | Screenshot came out as one flat colour | The boot veil (`.app-frame::after`) only fades through its animation; animations are off in the copy | Veil hidden in the copy (3.22.0) |
| 10 | Sunday reset | Card would only appear after a reload (stuck in "1 more") | Decided after mount, so a late banner waits behind the shown one | Decided in the server render in the student's time zone (3.22.0) |
| 11 | Scans, phone, slow | Grid of scans dropped 52 px about a second in (CLS 0.035) | The Scan button in the heading appeared only after the page checked for a camera | Phones known from the user agent on the server, so the button is in the first paint. CLS 0.000 (3.23.0) |
| 12 | First launch on a new device | Painted light, then dark | With nothing saved, the first paint fell back to light while the launch screen and most student phones are dark | With nothing saved, the first paint follows the device setting (Settings shows Auto) (3.23.0) |
| 13 | Today, slow phone (found by the sweep) | Whole page went blank for ~4 frames and redrew | The Holiday banner's "leaves in 5d 4h" (and the greeting, at noon/6 PM) ticked over between the server render and hydration; React threw the page away and redrew it | Those clock-based lines accept a one-step difference (`suppressHydrationWarning`); checked with the browser clock 1 h ahead: no mismatch (3.23.0) |

## Open

| # | Where | What | Why not fixed yet |
|---|---|---|---|
| A | First launch on a new device | If the account's saved look differs from the device setting, it can still switch once after sign-in | The account's look arrives after the first paint. Fix would be a theme cookie set at sign-in; left for a daytime session (touches auth). |

## Sweep results (Dec 15, production build, CPU slowed 4x)

`scripts/perf/flashcheck.mjs`, every painted frame, desktop 1440x900 and phone 390x844:
launch Today, tab switches, Rewards (scrolled), Projects, Settings (scrolled), Scans, More,
assignment window open/close, New task open/close, notifications open/close, Ask open/close.

- First pass: 21 of 22 flows clean. Phone tab switch: one blank redraw = #13 above.
- After the fix: phone tab switch (Today → Calendar → Inbox → More → Today, tapped on the tab bar): 0 flags.
- Paired perf (5 runs, back to back vs the pre-overnight build): CLS 0.000 everywhere
  (Today, Scans, assignment window; desktop and slow phone).

Not covered tonight: iOS Simulator recordings (needs your phone/simulator time; see the morning
checklist), Safari/WebKit frame recording (Playwright WebKit has no screencast; WebKit was used
for functional checks), a 1280x720 frame pass of every flow (done for the reading room only).

Known edge left: crossing midnight while a page is still loading redraws Today once (the date,
daily quote and day counts all change); rare enough to leave.
