# Simplify Docket: plan (Phase 1)

Status: **draft, waiting for Rishaan's approval** (2026-12-15). Branch `web/simplify`.
Interview answers: top of `HANDOFF.md`. Before screenshots: `docs/simplify/before-*.jpg`. Rendered after mockups: `docs/simplify/mockups.html`.

**Goal:** a planner a student understands in five seconds. Simple by default, power one tap away, games only for people who pick Fun.

---

## 1. What the best products do (and what we take)

| Product | What it does | What Docket takes |
|---|---|---|
| **Things 3** | Today is a list. Tags, deadlines, areas exist, but appear only when you use them. One "+" everywhere. | Today = greeting + list. Details appear only after you use them (empty fields hidden). |
| **Apple Reminders / Calendar** | Smart lists (Today, Scheduled, Flagged) are just *counts*; tap to see. Detail view shows only filled fields, the rest behind "Details". | The "needs you" chips (missing, teachers, starred) are counts that open a peek. "More details" in the windows. |
| **Todoist** | Karma (gamification) exists but is **off the main path**: one small number in Productivity, opt-out in Settings. | Fun is a mode, not the product. In Simple, zero game UI. |
| **Linear** | Ruthless defaults, ⌘K for everything, one primary button per view, secondary actions in "•••". | One primary action per screen; everything else in one ••• menu; ⌘K stays the power path. |
| **Notion** | Progressive disclosure: a blank page with "/" for power. Sidebar shows only what you made or pinned. | Sidebar = 4 pages + your classes. Everything else is on More, pinnable. |
| **Superhuman / Arc** | Onboarding teaches 3 moves, not 30. Power is keyboard-first and invisible until wanted. | Short 3-step tour. Shortcuts live in Help, not in menus. |
| **Duolingo** | Gamification *is* the product there, so it works. When it's not the product (e.g. Todoist, Apple Fitness), it's a separate, optional surface. | Fun lives in one place (Rewards) plus small touches; Simple has none of it. |
| **Apple HIG / Material** | One primary action per view; hierarchy by size and weight, not boxes; group secondary actions; sheets for focused tasks. | One big title, one quiet line, one filled button. Fewer cards inside cards. |

**Methods applied**
- **Hick's law:** fewer visible choices = faster decisions. Today goes from ~10 blocks above the list to 3. The avatar menu goes from 14 items to 7.
- **Progressive disclosure:** show counts, reveal rows on tap. Nothing is deleted from reach; it moves one tap away.
- **Defaults do the work:** most people never change settings, so the default *is* the product. Default = Simple for new accounts until they pick Fun.
- **Cognitive load audit:** every element below has a reason to exist on its screen or it moves.
- **First-run:** real data on Today within a minute; teach 3 moves; no empty states without a next step.

---

## 2. The model: Simple and Fun

- **One switch: Fun** (`RewardPrefs.enabled`, already exists, so nobody's data changes). Fun = rewards, XP, gems, streaks, quests, leagues, friends, shop, pets, holiday event, seasonal effects (lights, snow, Christmas mode, countdown).
- **New accounts:** onboarding asks once, after Canvas connects: *"How do you want Docket?"* **Simple** (just your planner) / **Fun** (streaks, rewards and friends on top). Stored as `prefs.modeChosen` (date). If an account skips onboarding somehow and is newer than the release, it's Simple.
- **Existing accounts:** asked once (a one-time sheet the next time they open Docket): *"Docket can be simple now. Keep Rewards on, or switch to a simple planner?"* with a small picture of each. Until they answer, nothing changes. **Nobody loses XP, gems, items, streak history or league history**; switching Simple only hides it. Turning Fun back on restores everything as it was.
- **Streak while Simple:** the streak is frozen, not broken (Simple days count as break days), so switching back doesn't punish anyone. (Decision for you, see Open questions.)
- **Zero JS when off:** in Simple, these never load: `XpWatcher`, `FxLayer`, `SnowLayer`, `HolidayWelcome`, `RewardsTour`, `GuideCeremony` gate, `TodayEventBanner`, `InvitePrompt`, the reward avatar art, league/friends fetches, the Christmas lights and tree. They move behind `next/dynamic` imports that only run when Fun is on (checked with the bundle analyser on `/today`).
- **CLAUDE.md:** add an exception: *"Gamification and seasonal effects are opt-in (Fun mode). Everything else still defaults on."*

---

## 3. Complexity audit

Verdicts: **Keep** / **Move** (one tap away) / **Merge** / **Fun** (only in Fun mode) / **Toggle** (Settings > Features, default on) / **Delete** (later, after usage numbers).

### Today (before: `docs/simplify/before-today-desktop.jpg`, `before-today-phone.jpg`)
| Element | Verdict | Why |
|---|---|---|
| Christmas lights along the top | **Fun** | Decoration; it's the first thing you see and it says "game". |
| Canvas problem banner | **Keep** (calmer) | Real problem. Make it one line: "Canvas hasn't synced in a month · Reconnect", not a red box with two buttons. |
| Date line | **Keep** | Orientation. |
| "10 days to Christmas" countdown | **Fun** | Seasonal. |
| Greeting | **Keep** | Warm, one line. |
| Daily quote | **Toggle (off by default)** | Nice, not needed. Customize Today keeps it. |
| Streak pill ("🔥 0") | **Fun** | Game UI. |
| Customize Today icon + "•••" in the hero | **Merge** | One "•••" (Plan tonight, Focus timer, Share my week, Customize Today). |
| Summary line ("0 due today · 9h of work · 0 done") | **Keep** | The most useful line on the page. |
| Catch up row (red, "21 missing") | **Merge** into the needs-you line | One chip "21 missing" instead of a big red row. Red only for the count. |
| Holiday event banner | **Fun** | |
| "1 more · Invite a classmate" row | **Fun** (invite), **Move** (install/push prompts to Settings + one quiet prompt after the 3rd visit) | Prompts that serve Docket, not the student. |
| Sunday reset ("Your week ahead") | **Keep** (one banner slot, Sundays) | Planner value. Already one banner at a time. |
| Up next card | **Keep** | The "what do I do now" answer. Focus + Open stay; its "•••" stays. |
| Right column: Catch up list | **Move** to the needs-you chip + Missing tab | Duplicate of the Missing tab. |
| Right column: Tonight's plan | **Move** into Up next (planned items rank first, already) + hero "•••" | |
| Right column: Starred | **Move** to the needs-you chip; stars stay inline on rows | |
| Right column: New from teachers | **Move** to the needs-you chip + inline row badges | See §4. |
| Filter tabs (This week, Next week, Everything, Missing, Done) | **Keep** | Counts only on the selected tab and Missing (already). |
| Date / Class sort | **Keep** (icon menu) | Power, already small. |
| Floating assistant orb (desktop, bottom right) | **Open question** | Ask is already in the search bar and ⌘K. Two doors to the same room. I'd remove the floating orb on desktop. |
| Today tab badge on phone (red "9") | **Change** to no badge | A red count on the page you're already on is noise. Inbox keeps its unread badge. |

### Top bar
| Element | Verdict | Why |
|---|---|---|
| Search with "Ask" | **Keep** | The power path (⌘K). |
| New task | **Keep** | The primary action. |
| Customize palette button | **Move** to avatar menu | Used rarely. |
| Bell | **Keep** | Docket's own notifications (reminders, Docket news). Teacher stuff = Inbox. |
| Avatar (reward avatar art, frame) | **Fun** (art); Simple = initials | |
| Avatar menu (14 items) | **Merge** to 7 | Name + sync line (tap to sync now), [Rewards row, Fun], Customize Docket, Dark mode, Settings, Help ▸ (Report a problem, Suggest a feature, Keyboard shortcuts, Replay tour), [Admin/Guide if any], Log out. "Friends · +gems an invite" is Fun only. "Sync with Canvas" folds into the sync line. |

### Sidebar
| Element | Verdict | Why |
|---|---|---|
| Wordmark, pencil (Customize sidebar), hide button | **Merge** | Pencil moves into the sidebar's right-click / More > Customize. Keep wordmark + hide. |
| Workspace card (avatar, name, Canvas host, ⇄) | **Change** | Show it only if you have 2+ workspaces; otherwise the Canvas host is in the avatar menu. |
| Today, Calendar, Inbox, Grades, Rewards | **Keep 4**, Rewards **Fun** | Agreed in Phase 0. |
| Classes | **Keep** | |
| More, Settings | **Keep** | Settings' "something new" dot stays. |

### Phone tab bar
Today, Calendar, **+**, Inbox, More: **keep** (already right). Remove the Today count badge. More is where everything else lives.

### Assignment window (before: `docs/simplify/before-assignment.jpg`)
| Element | Verdict |
|---|---|
| Class chip, title | **Keep** |
| "Was due 1 month ago · 10 points · File upload" | **Keep**, one line |
| Mark done button (top right, outline) | **Change**: one filled primary button. If it takes a Canvas submission: **Turn in**; otherwise **Mark done**. |
| 5 icons (focus reading, star, hide, people/share, close) | **Merge**: ★ star stays (one tap, used a lot), everything else in **•••** (Focus reading, Hide, Share, Open in Canvas, Summarize, Make notecards), then ✕. |
| 4-step progress (Planned, Working, Turned in, Graded) | **Change**: only once you've started, turned in, or it's graded. Not for planned work. |
| Tabs: Instructions / Notes / Comments and history | **Keep**, but Comments shows a count and only appears if there are any; Notes stays. |
| "1 min read", text size, Summarize, Make notecards | **Move** to ••• (text size → Focus reading). |
| Turn it in card | **Keep** (it's the point). |
| Details: Due, Points, Turn in by | **Keep** Due + Points. "Turn in by" is in the header line already. |
| Priority, Time it'll take, Work on it, … | **Move** under "More details" (collapsed, remembered open if you use it). Filled fields show even when collapsed. |
| Blurred smear behind the instructions | **Fix** (glitch). |

### Task window (before: `docs/simplify/before-task.jpg`)
| Element | Verdict |
|---|---|
| "Task" chip, title, Mark done, due chip | **Keep**; due chip opens the date picker. |
| Steps / Notes tabs + "Break it into steps" | **Keep** Steps + Notes (one page, Notes under Steps); "Break it into steps" in •••. |
| Date card + 6 quick date chips (Today, Tomorrow, This weekend, Next week, Pick, Clear) | **Move**: the chips appear when you tap the date. |
| Focus mode, Take notes tiles | **Move** to ••• (Notes is already on the page). |
| Details: Status, Priority, Class, List, Repeat, Time it takes | **More details** (collapsed), filled ones visible. |

### Settings (Account, Canvas, Calendars, Notifications, Appearance, Rewards, Wellbeing, Workspaces, Help, What's new)
| Element | Verdict |
|---|---|
| Rewards tab | **Merge** into a new **Features** tab: Fun (with what it includes), then switches for pages: Flashcards, Scans, Notes, Insights, Office hours, Groups, Projects, Focus timer, Daily quote, Shake to report. Off = gone from More, search, sidebar. |
| Appearance + Customize dialog | **Keep** both; Appearance links to Customize. Seasonal effects switch lives in Customize > Effects (only shown in Fun). |
| Help: Report a bug + Report a glitch | **Merge** into "Report a problem" (one dialog, screenshot toggle; shake still opens it). |
| Calendars | **Rename** "Calendars and tasks", adds Google Tasks (Phase 3). |
| The rest | **Keep**. |

### More page (before: `docs/simplify/before-more-phone.jpg`)
| Element | Verdict |
|---|---|
| Profile card, Classes, Missing, Starred, Notes, Grades tiles | **Keep** (fix "9 missing" vs Today's "21": they must use the same count). |
| Rewards group (Progress, League, Friends, Awards, Style) | **Fun**; one "Rewards" row in Simple that says "Off · Turn on". |
| Your work, School groups | **Keep**, minus pages switched off in Features. |
| Docket group: Invite friends, Docket Guides | **Fun** / keep Guides only for guides. |
| Help group (5 rows) | **Merge** to 3 (Report a problem, Suggest a feature, Replay tour; shortcuts on desktop). |

### Rewards page (before: `docs/simplify/before-rewards.jpg`)
Fun only. Unchanged inside, except: the holiday banner sits in the Holiday tab, not above every tab; League "Leave" asks first (Phase 3).

### Onboarding
Welcome → School → Connect → Build → **Choose (Simple / Fun)** → Done → Today with a **3-step tour** (1. tap a row to open it, 2. New task, 3. Ask Docket). The current tour is a "two minute walk"; it stays in Help as "Replay the full tour".

### Global extras that interrupt
| Element | Verdict |
|---|---|
| XP toasts, level-up, confetti (`XpWatcher`, `FxLayer`) | **Fun** |
| Holiday welcome, rewards tour, guide ceremony | **Fun** |
| Snow layer | **Fun** |
| Announcement popup / broadcasts / admin messages | **Keep** (rare, from you) |
| Week recap | **Keep**, but Simple version shows work done, not XP |
| Pull to refresh, offline pill, crash log | **Keep** (invisible until needed) |

### Delete candidates (hide now, delete after usage numbers)
Pets/companion, battle pass, weekly drop, daily chest, `/upcoming` (= Today's Next week tab), `/missing` and `/completed` pages (= Today tabs; keep as redirects), `/activity` (= Inbox). I'll pull how many students used each in the last 30 days from Admin before proposing actual deletion.

---

## 4. Today: where teacher updates, starred and missing go

The right column does four jobs: missing work, tonight's plan, starred, and new from teachers. Removing it can't lose those. The answer: **one "needs you" line of chips under the summary**, plus **badges on the rows they're about**.

```
 Tuesday, December 15
 Good evening, Maya                                          •••
 3 due today · 2h 30m of work · 1 done
 ( ● 4 missing )  ( ✉ 2 from teachers )  ( ★ 3 starred )        ← only the chips that aren't zero
```

- **Each chip opens a peek** (a popover on desktop, a sheet on phone) with up to 6 rows and one link: "Catch up on 4" (the existing Catch up focus flow) / "Open Inbox" / "All starred". Rows in the peek work like list rows (check off, open).
- **Teacher updates attach to the work they're about:** an assignment that got a grade, a comment, or a teacher edit shows a small badge on its row ("Graded 9/10", "New comment") until you open it. Announcements not tied to an assignment only show in the chip and Inbox.
- **Starred:** stars stay inline on the rows; starred items sort to the top of their day.
- **Tonight's plan:** already ranks first in Up next; the hero "•••" shows "Tonight's plan · 3".
- **When everything's zero, the line isn't there at all.** Nothing to look at = nothing on screen.
- Phone: the chips scroll sideways if they don't fit (they usually will: at most 3).

Why chips and not a card: a card is always there and always the same size; chips are zero-height when there's nothing, are counts (Apple Reminders' smart lists), and put the detail one tap away (progressive disclosure).

---

## 5. Sketches (after)

Full rendered versions: `docs/simplify/mockups.html`.

### Today, desktop (Simple)
```
┌────────────┐ ┌───────────────────────────────────────────────────────────────┐
│ ✓ Docket ⫶ │ │      ( 🔍 Search or ask          ⌘K  Ask )   [+ New task]  🔔  MC │
│            │ └───────────────────────────────────────────────────────────────┘
│ ☀ Today    │   ⚠ Canvas hasn't synced in a month · Reconnect                 ← only if broken
│ ▦ Calendar │
│ ✉ Inbox  2 │   Tuesday, December 15
│ 🎓 Grades  │   Good evening, Maya                                         •••
│            │   3 due today · 2h 30m of work · 1 done
│ CLASSES    │   ( ● 4 missing ) ( ✉ 2 from teachers ) ( ★ 3 starred )
│ ● AP Bio   │
│ ● Calc BC  │   ┌ Up next ────────────────────────────────────────────── ••• ┐
│ ● Chem     │   │ Unit 3 Review Sheet                                        │
│ ● English  │   │ ● AP Biology · due today 8 PM                              │
│ ● Spanish  │   │ [ Focus ]  [ Open ]                                        │
│ ● History  │   └────────────────────────────────────────────────────────────┘
│            │   ( This week 3 | Next week | Everything | Missing 4 | Done )   ⇅
│            │   Today
│            │   ○ Unit 3 Review Sheet         AP Biology      8 PM   Graded 9/10
│            │   ○ ★ Vocabulary Unit 6          English 11     11:59 PM
│ ⊞ More     │   Wednesday
│ ⚙ Settings │   ○ Poetry Annotation            English 11     8 AM
└────────────┘
```

### Today, phone (Simple)
```
┌─────────────────────────────┐
│ ( 🔍 Search or ask )  🔔  MC │
│                             │
│ Tuesday, December 15     •••│
│ Good evening, Maya          │
│ 3 due today · 2h 30m · 1 done│
│ (● 4 missing)(✉ 2)(★ 3)      │
│ ┌ Up next ───────────────┐  │
│ │ Unit 3 Review Sheet    │  │
│ │ AP Bio · today 8 PM    │  │
│ │ [ Focus ]   [ Open ]   │  │
│ └────────────────────────┘  │
│ (Week 3|Next|All|Missing|Done)│
│ Today                       │
│ ○ Unit 3 Review Sheet  8 PM │
├─────────────────────────────┤
│ ☀ Today  ▦ Cal  (+)  ✉ 2  ⊞ │   ← no badge on Today
└─────────────────────────────┘
```

### Top bar
```
BEFORE  ( 🔍 Ask "what's due tomorrow?"  ⌘K  Ask )  [+ New task]  (🎨 🔔•)  (MC with reward frame)
AFTER   ( 🔍 Search or ask              ⌘K  Ask )  [+ New task]   🔔      MC
```
Avatar menu after:
```
Maya Chen
Synced 5 min ago · ↻
──────────────
🔥 Rewards · Level 6            (Fun only)
🎨 Customize Docket
🌙 Dark mode
⚙ Settings
? Help                     ▸   (Report a problem · Suggest a feature · Keyboard shortcuts · Replay tour)
──────────────
↩ Log out
```

### Assignment window
```
┌──────────────────────────────────────────────────────────────────────────────┐
│ ● AP Biology                                                   ★   •••   ✕  │
│ Unit 3 Review Sheet                                                          │
│ Due today, 8:00 AM · 10 points · File upload                  [ Turn in ]   │
├───────────────────────────────────────────────┬──────────────────────────────┤
│ Instructions   Notes   Comments 2             │  Turn it in                  │
│                                               │  ┌ Drop your work here ┐     │
│ Complete both sides.                          │  └ or choose files     ┘     │
│                                               │                              │
│                                               │  Due    Mon, Nov 9 · 8 AM    │
│                                               │  Points 10                   │
│                                               │  More details ⌄              │
└───────────────────────────────────────────────┴──────────────────────────────┘
••• = Focus reading · Summarize · Make notecards · Hide · Share · Open in Canvas
```
Phone: same order in one column; Turn in is a sticky button at the bottom.

### Sidebar
```
BEFORE                         AFTER
✓ Docket        ✎ ⫶            ✓ Docket          ⫶
[MC Maya Chen ⇄]               (workspace card only with 2+ workspaces)
☀ Today                        ☀ Today
▦ Calendar                     ▦ Calendar
✉ Inbox                        ✉ Inbox      2
🎓 Grades                       🎓 Grades
🔥 Rewards                      (🔥 Rewards only in Fun)
CLASSES …                      CLASSES …
⊞ More                         ⊞ More
⚙ Settings •                   ⚙ Settings •
```

### Phone tab bar
Unchanged layout (Today, Calendar, +, Inbox, More). Today's red count badge goes; Inbox keeps unread.

---

## 6. Order of work (Phase 2)
1. Fun mode plumbing: `modeChosen`, new-vs-existing rule, `useFun()` hook, dynamic imports for every Fun-only piece, bundle check.
2. Today: hero cleanup, needs-you chips + peeks, row badges, remove the rail, banners (Fun-only ones gated), phone badge.
3. Top bar + avatar menu + sidebar + More + Settings > Features (+ merged Report a problem).
4. Assignment window + task window.
5. Onboarding Choose step, existing-user sheet, 3-step tour.
6. Fresh-account test (`src/test/fresh-student-access.test.ts`), perf (CLS 0.000, LCP no worse), changelog + VERSION, merge to `test`.

Then Phase 3 (league leave confirm, Google Tasks), Phase 4 (motion system + iPhone sheet/popup fixes).

---

## 7. Open questions for you
1. **Floating assistant orb on desktop:** remove it (Ask stays in the search bar and ⌘K)? *Recommended: remove on desktop, keep nothing extra on phone (Ask is already in the phone search bar).*
2. **Streak while Simple:** freeze it (no loss when switching back)? *Recommended: freeze.*
3. **Existing-user question:** a one-time sheet when they open Docket (sure to be seen) or a card in Today's banner slot (quieter, may be ignored)? *Recommended: the sheet, once.*
4. **Sunday reset** ("Your week ahead" banner on Sunday evenings): keep it in Simple? *Recommended: keep, it's planning, not a game.*
