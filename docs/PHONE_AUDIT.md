# Phone audit (Dec 11 2026)

How: Docket added to the home screen of the iPhone 17 Pro simulator (iOS 26,
Safari "Open as Web App") and recorded from the home-screen tap
(`perf-artifacts/phone-audit/launch-17pro.mp4`, gitignored), plus every app
screen at 402×874 (17 Pro) and 375×667 (SE) in Playwright WebKit with an iPhone
user agent and standalone mode faked (`node scripts/perf/phone-shots.mjs`;
sheets in `perf-artifacts/phone-audit/shots/`). Demo student = `scripts/perf/seed.ts`.

## What already feels native (keep)
- Floating glass tab bar with a draggable lens (`mobile-nav.tsx`), centre + for New task.
- Edge swipe back (`edge-swipe-back.tsx`), pull to refresh, swipe rows, vaul sheets.
- `viewport-fit=cover`, no zoom, `black-translucent` status bar, safe-area padding.
- No tap highlight / callouts on chrome, `overscroll-behavior: none` on the shell.
- Service worker: offline reading of pages and data, push, app badge.
- Settings is already an iOS grouped list.

## Problems, worst first
1. **Launch is 3 s of pure black** (#000) before the first page. iOS showed neither the
   `apple-touch-startup-image` (it exists, 1206×2622 for this phone) nor the manifest
   colour. Nothing bridges launch → page, so it reads as broken.
2. **Today buries the list.** Four stacked cards (invite banner, greeting, holiday
   banner, Up next) before the first assignment: on the SE the list starts below the fold.
3. **Rows truncate titles.** Upcoming/Starred rows carry flag + scan + star icons on the
   right, so "Problem set 4.3: Eng…" on a 375 pt phone. The trailing icons are tap targets
   people rarely use from a list.
4. **Tab bar legibility.** Glass is 56 % opaque: page text behind it competes with
   the labels when blur is weak (the WebKit screenshots show "Tomorrow" behind "Today").
5. **Tab bar never gets out of the way** while reading long lists, and only Inbox has a
   badge (nothing says Today has work due).
6. **Every page opens with a header card** (glass box around the title and a one-line
   description) under a persistent search/bell/avatar bar: ~190 pt of chrome before
   content. iOS apps use a large title on the page itself.
7. **Calendar has two rows of controls** (Today ‹› / filters / sync / + and Day/Week/Month/List).
8. **Login/sign-up is a bordered desktop card** floating on grey.
9. Empty states while loading (Insights, Rewards › Friends, Files) are blank boxes for a
   second or more on the phone.
10. Push notifications can only be turned on deep in Settings; nothing asks at a good moment.
11. No share target (sharing a link or text to Docket), no voice capture, the app-icon
    shortcuts miss Scan and Ask.

## Plan (this pass)
- Launch: an in-page splash identical to the splash image, painted with the first byte
  of HTML in standalone mode, cross-fading into the page once it has rendered.
- Tab bar: 72 % glass, hides on scroll down and returns on scroll up / at the top,
  Today badge = due today + missing.
- Today on phones: the invite and holiday banners become one compact row; rows drop
  the scan/flag icons on phones (still in the row's menu and on the assignment page).
- Page header cards become plain large titles on phones.
- Auth: full-bleed on phones (no card).
- Phone-only features: app-icon shortcuts (New task, Scan, Today, Ask), share target,
  voice quick capture, push opt-in after a moment of value, scan from anywhere.
