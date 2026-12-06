# Handoff: native app is now the web's mobile layout (2026-12-05)

**Branch:** `ios-native` (local, not pushed). Port map: `docs/WEB_PORT.md`. Screenshots: `docs/screenshots/ios-native/web-port-*.png`.

**Done:** Reused web assets (icon.svg logo, the orb rendered from orb-engine.ts, Bloom wallpaper, Fire/Owl/Gem art), and the web's exact logic runs in JavaScriptCore (`Resources/docket.js`, built with esbuild from the rewards engine, `parseTask`/`describeDue` and `searchScore`). Five tabs (Today, Calendar, Inbox, Classes, More holding Grades, Rewards, Notes, Settings). The top bar on every tab has always-on `.searchable` that opens the web command palette (Jump to, Ask Docket, Up next, Recent, Actions, live search over items, classes, notes and /api/search), plus the orb, a bell with a badge and the avatar menu. Today: header card (date, Christmas countdown, greeting, due today, missing, work, Catch up, Plan tonight, streak, level and XP), Up next with an AI tip and Then, the red Catch up card, This week, Starred, and one day-grouped list with a segmented Week/Next/All/Missing/Done picker. Catch up sheet matches the web modal. New task has one "Enter task here" field with live parsing, date and class chips, the web's options, and Add in the toolbar. Ask streams NDJSON from /api/ai/agent. Bloom uses the web tokens and the account's accent. Demo data is generic and never shows when a token exists.

**Dock fallback:** `Tab(role: .search)` as a plus made iPhone add a "•••" More tab (it caps the bar at 5), so the system bar is hidden and a custom glass dock (5 tabs plus a glass plus circle) is used instead. It never minimizes.

**Stubs:** Plan tonight and Grades open the website. Focus is a simple timer. Calendar is an agenda list, not a month grid.

**Not verified:** real sign-in and account data (simulator had no token, so `-demo` was used), Ask streaming against the server, Paper, Night and Christmas themes, 120fps on hardware.

---

# Handoff: native app visual redesign (2026-12-05)

**Branch:** `ios-native` (local, not pushed). Visual layer only for Login, Today, New task; API, auth, Keychain and data code unchanged.

**Done:** "Elegant Liquid Glass". `Theme` (UI/Theme.swift) in the environment with Bloom (default), Paper, Night, Christmas: slow 3x3 MeshGradient wallpaper (still with Reduce Motion), accent, ink, secondary ink, 3 tile fills; all text pairs checked at 4.5:1 or better. Picked by `@AppStorage("theme")` (launch arg `-theme night`); a More picker is still to do. Serif display type, SF Rounded numerals. Login: grained mesh header, serif wordmark and italic tagline, `LoginHero` 200pt slot (gradient placeholder until an image named LoginHero is added), glass sheet with segmented Log in / Sign up, pill fields, Apple and Google. Today: toolbar (Inbox badge, Search, Ask orb, plus that zooms into New task), two-tone serif headline, class tiles, Up next glass hero with live countdown, week strip (glass capsule, matched geometry; tap a day to filter), tasks with a filter Menu (adds Starred) and a Completed disclosure; checked rows slide into Completed. New task: medium/large detents, serif title, date and class glass chips, DatePicker chip once a date is set, Add in the toolbar; the old extra fields live under More options.

**Stubs:** Sign in with Apple is wired to a stub (no server endpoint, and a free team can't add the capability); it shows "coming soon". Focus shows "coming soon". Streak/level capsule shows only in `-demo` (rewards progress isn't computed natively). Plan, Starred panel and From your teachers were dropped from Today (Starred is a filter now; Inbox is in the toolbar). Swipe actions don't work outside List, so Star and Hide are in the long-press menu.

**Not verified:** real sign-in and data, check-off by touch, Paper and Christmas on device, 120fps on hardware. Screenshots: `docs/screenshots/ios-native/`.

---

# Handoff: native SwiftUI app (2026-12-05)

**Branch:** `ios-native` (local, not pushed). **Project:** `ios/Docket Native/`. Design rules: `docs/DESIGN_BRIEF.md`. `mobile/` untouched.

**Done:** API client (docketplanner.me), email + Google sign-in, session token in Keychain, themes + wallpaper, shared check-off with undo and celebration, tabs, toolbar (Search, Inbox with badge, Ask, New task), Today, Catch up, New task sheet. Release build installed on iPhone 13 (launch blocked: phone was locked).

**Not verified:** real sign-in and real data (screenshots use `-demo` sample data, Debug only), check-off/undo/celebration by touch, saving a new task, scroll frame rate (iPhone 13 is 60Hz).

**Left:** Calendar, Classes, Rewards are placeholders; More is account + sign out. Inbox is read-only; Search is local; Ask is a placeholder. No assignment/task detail screen. Today lacks Plan tonight/tomorrow, streak/rewards progress, Focus timer, date/class grouping toggle.

**Build:** `xcodebuild -project "ios/Docket Native/Docket Native.xcodeproj" -scheme "Docket Native" -destination 'platform=iOS Simulator,name=iPhone 17 Pro' build` (launch args `-demo`, `-demo -newTask`).

---

# Handoff: phone app redesign (Mac version)

**Branch:** local `claude/project-thread-in6dgu`, not pushed. Intended remote: `claude/app-redesign-mac`. The remote in6dgu holds a separate cloud version (c0e9bf9).
**Last code commit:** 12d4225

**Done:** Rewards/Shop, New task and class page redesigned. Shared check-off animation with undo and a day-done celebration. Glass panels resize with their content. Installed on iPhone 13 as "Docket", next to "Docket Cloud".

**Left:** Rishaan picks a version. Then push, and apply the components to the other screens.

**Design decisions:** native large titles over the wallpaper, with a hard scroll edge. Panel glass is a background layer. No LayoutAnimation under glass. One accent color. 8pt rhythm. Real item art.

**Inspo:**
- Journal (dark): rich dark glass, bold titles, one warm accent.
- Projects (gradient): textured gradient header with progress.
- Soft blue: calm spacing, real art instead of placeholders.

**2026-12-05:** Added working rules to CLAUDE.md. Pushed local `claude/project-thread-in6dgu` to origin `claude/app-redesign-mac`; origin in6dgu (cloud version) left untouched.
