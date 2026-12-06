# Repo layout (updated 2026-12-06), read this first

- One folder: `~/Developer/docket`. The old `docket-usability` worktree was removed on 2026-12-06.
- `main` = production (docketplanner.me). Only when you say "ship".
- `test` = test site (test.docketplanner.me) and where everything comes together. Renamed from `redesign` on 2026-12-06.
- `ios-native` = iPhone app (`ios/Docket Native/Docket Native.xcodeproj`, plus `native/`) until it merges into `test`.
- Every task: commit first, check out the right base (`test` for web, `ios-native` for iPhone), create a short branch `web/<task>` or `ios/<task>`, merge it into the base when done, then delete it.
- Push to `test` after web work. Ship to `main` only when you say "ship".
- One chat at a time. Never create `claude/project-thread-*` branches for real work.
- Open PRs, all into `test`: #128 phone app (Expo, `mobile/`), #129 native app, #130 website refresh.
- `~/Developer/docket-git-backup`: old copy of `.git`. Don't use. Delete once everything is confirmed safe.
- Unfinished: `claude/project-thread-a434qq` (Terms/Privacy WIP) and local `app-build`. Don't delete.
- Archived: old QA notes in `docs/archive/`. Deleted remote branches with tip SHAs are in `docs/archive/deleted-branches.txt` (restore with `git push origin <sha>:refs/heads/<branch>`).
- Skills live in `~/.claude/skills`. Project `.claude/skills` keeps only the Docket-specific and untracked installs.

---

# iOS roadmap (features to rebuild natively)

From the Expo app in PR #129 (archived, see below). Reuse the website's art; don't redraw it.
- [ ] **Shop with real item art.** The art is already in `public/shop-art/` (Fluent emoji PNGs, license file included). Today More > Rewards only links to the web Shop.
- [ ] **Rewards tab with panels and Fluent art** for the box and badges, also from `public/shop-art/`. Today it's a simple Rewards page under More.
- [ ] **Class page art header, progress, and a checklist that slides into Completed.**
- [ ] **Real avatar art.** Avatars are DiceBear open-peeps, built by `src/lib/rewards/avatar.ts` (config) and `src/components/rewards/avatar-art.tsx`. Use the same config so avatars match the web.
- [ ] **Inbox unread badge** on the bell.

# From PR #129 (Expo, archived)

Code is kept under tag `archive/pr-129` (PR #128 under `archive/pr-128`). Reference images are in `docs/design-inspo/`.

- **Branch:** `claude/project-thread-in6dgu`, last app commit `c0e9bf9`. Not merged.
- **Done:** tabs Today/Calendar/Classes/Rewards/More, with Inbox as a badged top-bar button. Shop with real art and avatar try-on. Title-first New task. Class page with art header and progress. Shared check-off animation and celebration. The Mac's rival version is installed as "Docket" (unpushed, `12d4225`).
- **Left (at the time):** Rishaan picks a version, then the other screens, Android, What's New. Decided 2026-12-06: the native SwiftUI app on `ios-native`.
- **Design:** 34/22/17pt type, minimum 13pt, no all-caps. 8pt rhythm, 24pt corners, 44pt targets. Glass behind text, never glass on glass. One accent. Respect Reduce Motion.
- **Inspo:** journal for calm dark spacing, greeting and week strip; meditation for full-bleed art, elegant headlines and glass buttons; projects for huge titles, textured gradient cards and round checks.

---

# Overnight run summary (2026-12-06), read this first

Everything is in local commits on `ios-native`. Nothing was pushed, merged, deployed or sent, and nothing wrote to your real account (all testing used `-demo` in the simulator).

**Done tonight:**
1. Phase 1: translucent top bar (`scrollEdgeEffectStyle(.soft, for: .top)`).
2. Phase 2: assignment and task page, and Calendar (Day, Week, Month, List).
3. Your mid-run request: the custom dock is replaced by Apple's own tab bar (TabView). Earlier attempts showed a "•••" More tab because there were 6 items. Now there are 5 (4 tabs plus the "+"), so iOS gives the "+" its own circle and adds no "•••". Inbox moved behind the bell.
4. Phase 3: Classes, class page, Grades and the what-if calculator. More > Grades is native now.
5. Performance and SE pass: Release build checked on SE (Today, Calendar List, Classes, More). New screens use flat cards for content and keep glass for the bar, sheets and buttons. No overlaps or bad wraps on SE after the fixes. Class hero buttons are text-only so they fit.

**Known issues:**
- I can't measure frame rate in the simulator, so smoothness still needs a real-phone check. Today's day panels and Calendar's List panels are still real glass, by an earlier design decision. If scrolling hitches on the phone, switch `RowPanel` (UI/ItemRow.swift) and `DayPanel` (Screens/CalendarView.swift) to `.card()`. That's a one-line change in each.
- A faint lighter band can show behind the class hero's buttons on some backgrounds. It's cosmetic.
- Demo data: Canvas's total (91.4%) and the demo grade model (93%) don't match. Real accounts use one source.
- Calendar and More show a small inline title by the logo. Today and Classes don't, because their serif headers already name the page.

**Real iPhone checklist:**
- [ ] Tab bar: switch tabs fast; scroll under it; "+" opens New task from every tab; bell opens Inbox.
- [ ] Today scrolls at 120 Hz with no hitches. Check off a row, then undo.
- [ ] Open an assignment and a task from Today and Calendar. Edit star, priority, reminder and notes, then check they saved on the web.
- [ ] Calendar: swipe weeks and months, tap a block, check the red now line.
- [ ] Classes: every card's grade matches Canvas. Open a class and try Updates, Materials links and the Grades tab.
- [ ] What-if: type scores on a weighted class; Reset.
- [ ] iPhone SE size, if you have one: nothing clipped.

Debug launch args: `-demo`, `-tab today|calendar|classes|more`, `-open assignment:<id>|task:<id>`, `-calMode day|week|month|list`, `-grades`, `-class <courseId>`, `-classGrades`, `-newTask`.

---

# Overnight log: Phase 3, Classes and Grades (2026-12-06)

**Done** (local commit on `ios-native`, not pushed):
- Classes tab: serif title, Classes | Grades switch, one card per class (color badge, name, term, missing and to-do counts, grade letter and %, a native progress bar in the class color, "67% done · 2 of 3"). Long-press for Grades, What-if, Open in Canvas.
- Class page (from a card, a report card row, or `-class <id>`): term, big serif name, teachers and head count, Syllabus / People / Canvas, the web's "Right now" sentence (same wording as lib/class-brief.ts), a 2x2 of Grade (or Done), Missing, Due this week, Next two weeks (work time, busiest day). Then Work (Missing, This week, Next week, Later, No due date, Done with Show all), Updates (announcements and discussions for the class, open as native text), Materials (syllabus, modules, pages, files), Grades (letter and %, where it came from, Graded / Waiting / Missing, "Full marks" note, What-if button, graded list).
- Grades (Classes tab switch, and More > Grades, which is now native): overall letter and average, GPA on the web's 4.0 table, graded N/M classes, grades back this week, report card, recently graded. This term / Past classes.
- What-if sheet: Canvas's categories and weights from /api/courses/:id/grade-model; type any score and the projected % and letter update live with the change from now; Reset; nothing is saved. Same maths as lib/grades.ts classPercent (checked by hand: 90.4% on the demo).
- Data: class extras (grade model, people, files, pages, modules, syllabus) load together when a class page opens and are kept for the session. Topics now keep their class, message and link.

**Skipped / decided:**
- Discussions sit under Updates instead of their own Discuss tab; no Groups tab (four segments fit on SE, six don't).
- Not ported: set a goal, grade insights, AI estimate, biggest wins, outlook, recent trend arrows, expanding a report card row in place (tap opens the class's Grades), teacher comments in Updates (they're in the Inbox), class color and badge editing, "Class meets today at" in Right now.
- Weeks start Monday on the class page (like the web's class brief) and Sunday on Calendar (like the web calendar).

**Test on a phone:** open each class; Syllabus, People and a file link; Updates on a class with announcements; Grades tab numbers against Canvas; What-if on a weighted class; More > Grades.

---

# Overnight log: system tab bar (2026-12-06)

**Done** (local commit on `ios-native`, not pushed): the custom glass dock is gone. The bottom bar is now Apple's own `TabView` tab bar (Liquid Glass, system animations and haptics, no custom drawing), so it scrolls and switches tabs as smoothly as Apple's apps. Tabs: Today, Calendar, Classes, More, plus the round "+" on the right (the system's separate trailing tab slot), which opens New task. The bar stays full size while scrolling. The undo toast sits above it.

**Decided:** iPhone's tab bar holds five items, so Inbox is no longer a tab. It lives behind the bell at the top (the sheet is now titled "Inbox", empty state "Nothing new"). Chosen over dropping More or the "+" because the bell already showed the same updates.

**Test on a phone:** switch tabs fast, scroll Today and Calendar under the bar, tap "+" from every tab, the bell opens Inbox, undo after checking something off.

---

# Overnight log: Phase 2 (2026-12-06)

**Done** (local commit on `ios-native`, not pushed):
- Assignment and task page, pushed from any row (Today, Calendar, Classes, Up next). Class chip, big serif title, one facts line ("Due in 4 days · 20 points · On paper or in class"), the web's journey (Planned, Working, Turned in, Graded), Focus as the one prominent button beside Mark done (same spring check, haptic), a glass Due/Class card, then Instructions / Notes / Comments (segmented), the turn-in card and a Details card (priority, reminder, repeat, time it'll take, work on it, turn in by, grade). Instructions are Canvas HTML rendered natively with tappable links, a text size toggle and Summarize. Notes save 700ms after typing stops and when you leave. Tasks get an editable title, Due (tap opens a native graphical DatePicker sheet with quick dates), Class menu, Steps and Links. Star in the toolbar; Ask Docket, Share, Open in Canvas, Hide (assignments), Duplicate and Delete (tasks) in the menu. All edits use the web's PATCH bodies.
- Calendar rebuilt: Day, Week, Month, List (native segmented picker), previous / Today / next, swipe left/right between periods, and a menu with New event, a Show filter (classes and events, assignments and tasks) and Plan tonight. Week is seven columns over an hour grid with colored blocks, overlap lanes, all-day row and the red current-time line; tapping a day header opens Day. Day has the 7-day glass strip and a full-width timeline. Month is a glass grid with colored due dots (gray bar for event-only days) and a glass day panel (Due, Schedule). List is two weeks of day panels. Events come from the same sources as the web (Canvas, Docket, linked calendar feeds, Google) and are cached with the rest. Weeks start on Sunday, like the web calendar.
- Feature list in docs/WEB_PORT.md. Screenshots in ios/docs/screenshots/.

**Skipped / decided:**
- Assignment due dates can't be edited: Canvas owns them and the web's PATCH schema has no dueAt. Due is editable for tasks only.
- Turning work in from the app (file/text upload to Canvas) is not native yet; the card says "Turn it in on Canvas" and opens Canvas. Comments are read-only with "Reply on Canvas" (I didn't want to build anything that posts to a teacher overnight).
- Not ported: peer reviews, rubric, quiz card, lock/late facts, AI "Suggest steps", task list picker, step reordering and minutes, editing or deleting events, Google event creation (New event makes a Docket event).

**Test on a phone:** open a few assignments from Today and Calendar; check-off, star, priority, reminder and notes (reload on the web to see they saved); a task's due date sheet; links in instructions; Calendar swipes in Week and Month, tap a block, the time line position.

---

# Overnight log (2026-12-05/06)

**Phase 1 done** (local commit, not pushed): the top bar and search bar are translucent glass again on every tab. They use `.scrollEdgeEffectStyle(.soft, for: .top)`, the system's short progressive fade, with no custom blur and nothing added to Up next. Checked in a Release build on SE with the list scrolled under the bar.

**Not started (usage limit reached):** Phase 2 (feature list in docs/WEB_PORT.md, assignment detail page, Calendar Week/Month), Phase 3 (Classes, class page, Grades with what-if), the perf pass and the SE sweep. The web screenshots you attached are the reference for those phases.

**Test on a phone:** scroll Today, Calendar and Inbox. Check that rows blur softly under the bar, the fade is short, and nothing lags.

---

# Handoff: no scroll blur, native segmented filter, native-style dock, New task Return (2026-12-05)

**Branch:** `ios-native`, pushed to origin `ios-native` (no PR). Only `ios/` and this file changed. The screenshots were sent in chat and aren't in the repo.

**Done:**
- Scroll blur: the top bar uses `.scrollEdgeEffectStyle(.hard, for: .top)` on every tab. That gives one even material that stops at the bar's bottom edge, in place of the tall progressive blur that blurred Up next early. The pinned filter's gradient band, which faded in on scroll, is now a plain `.thinMaterial` exactly the filter's height. The bottom scrim is one material layer from 8pt above the dock to the screen edge, with a 16pt fade, down from a 44pt fade over two layers.
- Filter: Week / Next / All / Missing / Done is now a native `Picker` with `.pickerStyle(.segmented)` (iOS 26's sliding, draggable glass thumb), with labels only. Each day header already shows its own count. It still pins under the top bar. `UI/GlassSlider.swift` is deleted.
- Dock: I tried the native `TabView` bar first, with the plus as a 6th `Tab(role: .search)` and no `tabBarMinimizeBehavior`. On iOS 26.5 (17 Pro) it still shows the system "•••" More tab, and the plus doesn't get its own circle. So the system bar stays hidden and `UI/GlassTabBar.swift` copies the native behavior: a glass capsule thumb that lifts to 1.08 on press, follows the finger while dragging, stretches up to 12% with speed and springs into the slot on release (which selects it). It gives a light impact haptic per tab crossed. The bar, thumb and plus have `glassEffectID`s inside the dock's `GlassEffectContainer`. The Inbox badge and `contentMargins(.bottom)` are unchanged, and the last row scrolls clear on 17 Pro and SE.
- New task: Return in the title field only dismisses the keyboard. It doesn't add the task or close the sheet; only Add saves. Notes still adds a new line. Steps and links still add an item on Return. Ask, search and login are unchanged.

**Verified:** Release build (`SWIFT_ACTIVE_COMPILATION_CONDITIONS=DEBUG` for `-demo`) on 17 Pro and SE: Today top, Today scrolled with the filter pinned, scroll end, and New task Return on 17 Pro.

**Not verified:** press, lift and drag on the dock, and drag on the segmented control. Neither can be held in a simulator screenshot, so both need a real iPhone. 120fps on hardware.

---

# Handoff: calm Today, shared glass slider, Return keys (2026-12-05)

**Branch:** `ios-native`, pushed to origin `ios-native` (no PR). Screenshots: `docs/screenshots/ios-native/calm-*.png` (top, mid, drag and bottom, on 17 Pro and SE).

**Done:**
- Today: top bar unchanged. Hero glass card has the date line, a one-line serif greeting (`minimumScaleFactor` 0.6), a single summary line ("1 due today · 1 missing · 3h 30m of work", which drops the work part when it can't fit), the streak pill and a red Catch up pill row when anything is missing. XP bar, level, Plan tonight and Overachiever are gone. Up next shows the label, title (2 lines), due and countdown, and Focus/Open. Refresh, AI tip and Then are gone; Ask Docket and Plan tonight live in its "•••" menu. Then one glass slider (Week/Next/All/Missing/Done, with small counts) pinned under the top bar on a frosted band, and the list grouped by day, with one glass panel per day and hairline dividers. Starred items show a filled star inline (Star is still in the long-press menu). The Starred section, missing card, This week and the day strip are gone from Today.
- `UI/GlassSlider.swift`: shared by the dock and the filter. It has a tinted glass thumb that springs. Drag along it and the thumb follows the finger with a selection haptic per segment; the segment is chosen on release. `UI/DayStrip.swift`: the 7-day strip now sits at the top of Calendar and scrolls the agenda to the tapped day.
- Glass: real `glassEffect` (28pt) is back on the hero, Up next, slider, day panels, dock and plus, with `GlassEffectContainer` around related glass. The wallpaper stays static. This replaces the flat-fill cards from the previous section.
- Dock: a frosted scrim under the dock and home indicator stops rows showing through. The bar and the plus are both 64pt and centered, and the last row scrolls clear.
- New task: even spacing between the quick dates, Due and Class, with no clipping on SE. Calendar, Inbox, Classes and More headers each stay on one line on SE.
- Return keys (hardware keyboard, simulator):
  - New task: Return adds the task and dismisses the sheet, and Notes is the only multi-line field. In demo mode the task isn't saved, which is by design.
  - Ask: Return sends, an empty Return does nothing, and the field clears and keeps focus. The thread scrolls to the latest message.
  - Search: Return runs the top result, or Ask for a question, like the web. "grades" opens Grades and "what should I do first?" opens Ask. This fixes an existing bug where `onSubmit(of: .search)` sat inside the palette and never fired.
  - Login: Email Return moves to Password.

**Perf:** Release build (`SWIFT_ACTIVE_COMPILATION_CONDITIONS=DEBUG` so `-demo` works), flinging Today: the app process peaks at about 22–26% of one core and drops to 0% at rest. Instruments' Animation Hitches template isn't supported on the simulator, so frame pacing wasn't measured.

**Not verified:** Password Return logging in (I didn't send credentials to production; the code is `onSubmit { if ready { submit() } }`). 120fps and glass cost on a real iPhone. Dark themes. On the 17 Pro the first screen shows the hero, Up next, the slider and about one row, not two or three. Debug launch args: `-todayFilter <week|next|all|missing|done>`, plus the existing `-tab`, `-newTask`, `-scrollList`, `-scrollEnd`.

---

# Handoff: native app polish from real-iPhone testing (2026-12-05)

**Branch:** `ios-native`, pushed to origin `ios-native` (no PR). Screenshots: `docs/screenshots/ios-native/polish-*.png` (iPhone 17 Pro and iPhone SE 3rd gen; an SE simulator was created for this).

**Done:**
- Performance: wallpaper is static (no animated mesh). Content cards are a flat fill with a hairline instead of `glassEffect`, and list rows use a solid fill instead of `.thickMaterial`. Glass stays on the top bar, dock, sheets and key buttons (Catch up, Focus, Add). Today is one `LazyVStack` where every block and every day section is its own lazy child. Rows (`ItemRow`, `CatchUpRow`, `DaySection`) are Equatable, read no store state in body, and use due wording built once per rebuild in `Board` (along with counts, the day strip, done-by-day groups, the Calendar agenda and per-class work). `Store.calendar` is cached rather than rebuilt on every read. The only check-off animation is on the tapped row.
- Dock: a tinted glass lens slides behind the selected tab with a spring. Drag a finger along the bar and the lens follows it with a selection tick per tab, and the tab under the finger is selected on release. The plus stays a separate glass circle, labels always show, and the dock never collapses. Each tab gets `contentMargins(.bottom)` for the dock: a `safeAreaInset` outside NavigationStack never reached the scroll views, so the last rows sat under the bar. The undo bar now floats above the dock.
- Type and spacing: rows are at least 64pt tall with a 17pt medium title (2 lines), a 14pt meta line (scaled), a 28pt check, 16pt vertical padding and hairline dividers. Section headers are 20pt semibold with 24pt above, margins are 20pt and the greeting uses Large Title. Share moved to the long-press menu.
- This week card removed. In its place: a header row ("This week" plus "2 left, 4 done"), a 7-day strip from today with dots (tapping a day switches to Week or Next and scrolls to that day), then the Week/Next/All/Missing/Done control.
- Login rebuilt: a pastel grained gradient with the mark, serif "Docket" and tagline, and a white sheet (28pt corners) with a lavender Log in / Sign up pill, labeled Email/Password fields, Forgot password?, a black Log in pill, "Or log in with" and Apple plus Google side by side. The sheet keeps its height and the header takes the rest, up to 38%, stepping down to smaller layouts. Checked with no scrolling on SE in both modes, and with the keyboard open on SE in Sign up. Entrance: fade and slide.
- New task: a native Form with the single field, 4 quick due buttons (Today, Tomorrow, This weekend, Custom; no scrolling, they fit on SE), a Due row that opens a graphical DatePicker with time (0.75 and large detents), a Class menu with color dots, Priority/Reminder/Repeat menus, and Notes, steps and links. Parsing fills Due and Priority live (checked: "essay due friday 5pm high priority" sets Friday, 5:00 PM). Add is disabled until there is text.

**Stubs:** Sign in with Apple uses the real button but shows "coming soon": there's no server endpoint and no Sign in with Apple capability (a free team can't add it). "This weekend" means Sunday when today is Saturday.

**Not verified:** 120fps on hardware (no Instruments run), Pro Max (the layout math is proportional, but there's no screenshot), dark themes, real account data (the screenshots use `-demo`). Debug launch args added: `-tab <name>`, `-scrollList`, `-scrollEnd`. The scheme builds Release by default; use `-configuration Debug` for `-demo`.

---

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
