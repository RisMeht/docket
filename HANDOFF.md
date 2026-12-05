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
