# Web to iPhone port map (source of truth for ios/Docket Native)

1. **Tab bar** (app-shell/mobile-nav.tsx): Today, Calendar, Inbox, Classes, More; floating glass capsule, accent on the active tab. Circular accent "+" at the trailing end opens New task. Grades, Rewards, Notes, Settings live in More.
2. **Top bar** (topbar.tsx): search pill with rotating hint ("Search or ask", "Try “grades”"…), Docket orb (opens Ask), bell with unread badge (inbox feed unread), avatar (account menu). Tap the pill: command palette.
3. **Command palette** (command-palette.tsx), "Search or ask anything". Empty: **Jump to** tiles Today #ff9f0a, Calendar #ff453a, Inbox #0a84ff, Grades #30d158, Missing #ff375f, Notes #ffcc00; **Ask Docket** 3 suggestions ("How do I catch up on my missing work?" / "Which of my N missing assignments first?", "Help me start <next>", "What should I work on tonight?"); **Up next** 3 upcoming assignments ("course · in 2 days"); **Recent** queries; **Actions** New task, Sync with Canvas. Typing: Pages and settings, Actions, Best matches (assignments, classes, inbox, tasks, notes from /api/notes, people/files/pages/events from /api/search?q=), Assistant ("Ask Docket"), Add "Create task “…”" (parse-task). Ask streams NDJSON from POST /api/ai/agent {messages, page, stream:true}: status, delta, reset, done{reply}, error.
4. **Today header** (today/page.tsx, PageHeading): eyebrow "Saturday, December 5 · 20 days to Christmas"; title "Good evening, <first name>"; stats "1 due today" (jumps to today), red "1 missing" (Missing tab), "5h 30m of work" (next 7 days of estimates); actions red "Catch up" (only if missing), "Plan tonight"; right side streak flame + number (orange #c2410c), level title, "Level N", XP bar "into / span XP". Progress = rewards engine computeProgress over /api/rewards state + assignments + tasks.
5. **Up next** (today/whats-next.tsx): accent bar in class color; "Up next · <course or Your task> · <due line> · <in 2 h 18 min>"; title; refresh (another pick), Focus (accent), Open / "Turn it in"; tip row (pet or orb) with the pick's reason and "Ask" (asks for a plan); "Then" two next picks with dot and "1 day late" tone. Empty: "You're all clear", "Nothing is due in the next two weeks.", "Add a task". Ranking: lib/whats-next.ts.
6. **Catch up card** (rail, danger/10 tint): big red count, "missing", "1 day late" or "Oldest is 3 days late", red "Catch up" button, then each missing row (check, title, class dot, class, red late label, hide).
7. **This week** (WeekGlance): "This week", "N left · M done", 7 day strip from today (weekday, day number, dot per item; tap jumps to that day), progress bar done/total.
8. **Starred** (SidePanel, warning star): "Starred N", up to 5 assignments + 5 tasks as compact rows.
9. **List** (glass card): tabs Week, Next, All, Missing (red count pill), Done, each with count; default Week (saved). Groups by day: "Today" (accent) / "Tomorrow" / weekday, date "Dec 7", count. Rows (task/task-row.tsx): round check, title, class dot + class, due time, share, star. Missing tab groups by class then "Your tasks · Past their date". Empty Week: "You're done for the week". Done: most recent first.
10. **Catch up modal** (today/catch-up.tsx): "Catch up  1 of 1", accent progress bar, "● <class or Your task>", 22pt title, "Was due Fri, Dec 4 at 11:59 PM · 1 day late" (red), "Open it →" (accent, "Open it to turn it in" if Canvas), Done ("Turned in"), "Won't do" (assignments), Skip. End: "You went through all of it", tally, Done.
11. **New task** (quick-add-dialog.tsx): one field (iPhone placeholder "Enter task here"), hint "Try “essay due friday 5pm high priority”"; date/priority lift out of the title as chips (parse-task.ts); date chips Today, Tomorrow, Weekend, Next week; Class, Priority, Reminder, Repeat (Every day, weekday, week, 2 weeks, month), Notes, Steps, Links. POST /api/tasks. Toast "Added, <describeDue>".
12. **Theme**: Bloom = public/themes/bloom-light.webp / bloom-dark.webp, accent #5856d6 (dark #aeabff), or the account's look.accent. Danger #c9302c, warning #b45309, success #1f7a45, ink #37352f / muted #5f5e5a. Radii 12/18/26.
13. **Assets reused**: app icon (pwa-icon mark), logo src/app/icon.svg, AI orb rendered by the web shader (orb-engine.ts), Fluent art fire/owl/gem from public/shop-art.

## Phase 2 feature list (from the web screenshots and source)

### Assignment detail (components/assignment/assignment-detail.tsx, task/task-detail.tsx)
Web opens it as a large dialog from any row (`?assignment=<id>` / `?task=<id>`); on iPhone it is a pushed page.
- Header: class chip (code badge or color dot + class name), star, hide from Today / show again (assignments), Open in Canvas, close.
- Title: 24 to 32pt. Tasks: the title is editable inline (Return saves).
- Facts line: "Due in 2 days" / "Was due 3 days ago" (red when missing), "N points" or "S of N points", how it's turned in ("File upload"), Missing/Excused badge.
- Mark done (CompleteButton). If Canvas still needs a submission, a confirm ("Turn it in first?") with "Mark done anyway". Done shows "Done", tap to undo.
- Journey: Planned (plannedFor day), Working on it (has notes), Turned in / Done (submitted time), Graded (score/points).
- Panes (segmented): Instructions, Notes (dot when notes exist), Comments and history.
  - Instructions: Canvas HTML from GET /api/assignments/:id `{description}`, "N min read", text size cycle (15/17/19, "AA"), Summarize (POST /api/ai/summarize-description `{assignmentId, description}` -> `{summary}`), loading shimmer, error "We couldn't load the instructions..." with Try again and View in Canvas, empty "No instructions came through from Canvas".
  - Notes: "Only you can see these. Start a line with [ ] to make a checklist." Saves 700ms after typing stops and on close: PATCH /api/assignments/:id `{personalNotes}` (tasks: PATCH /api/tasks/:id `{description}`).
  - Comments: GET /api/assignments/:id/submissions -> comments (author, body, createdAt, mine); reply box POSTs to the same URL. Submission history when submitted.
- Turn it in card: file/text/URL upload to Canvas (submit-panel.tsx), or "Turned in · Submitted 2 hours ago · late" with Submit again, or "Not open for submissions yet" / "Closed", or "Turn it in on Canvas" + Open in Canvas, or excused / no submission text. Quizzes get a quiz card.
- Details panel: Due "Tue, Dec 8 · 9:00 AM", Points, Turn in by, Priority (None/Low/Medium/High, PATCH `{priority}`), Time it'll take (ESTIMATES 10m..4h, PATCH `{estimateMinutes}`), Work on it (tonight..due day, PATCH `{plannedFor: "YYYY-MM-DD"}`), score ring when graded.
- Quick actions: Focus on this, Do it tonight (plannedFor today), Take notes, Summarize.
- Assignment facts (lock/unlock dates, late policy, attempts), peer reviews, rubric feedback.
- Task-only (task-detail.tsx): editable due with quick dates (Today, Tonight, Tomorrow, This weekend, Next week, Pick, Clear), status In progress, priority, reminder (reminderOptions: At due time, 1 hour before, Morning of, 1 day before, Tonight 8 PM, Tomorrow 8 AM, custom), repeat (daily, weekdays, weekly, biweekly, monthly), class, list, time it takes, steps (add, check, reorder, minutes, AI "Suggest steps" via /api/ai/task-steps), links, focus timer, duplicate, delete (DELETE /api/tasks/:id with undo toast).
- Assignment due dates come from Canvas and can't be edited (assignmentUpdateSchema has no dueAt). Reminder for assignments: PATCH `{reminderAt}`.

### Calendar (app/(app)/calendar/page.tsx, components/calendar/*)
- Header: month title ("December 2026", "Nov – Dec 2026" in week), subtitle ("Pick a day to see everything on it", "Nothing due · 53 events"), prev / Today / next, Day | Week | Month | List switch, Show (filter kinds and calendars), Plan (plan tray), + Event.
- Sources (calendar-data.tsx): Google events (/api/google-calendar/events), linked ICS feeds (/api/ics-calendars/events), Canvas events (/api/canvas/events), Docket events (/api/events), assignments and tasks with a due date (a 30 min block ending at the due time; red when missing; tick to finish, tap to open). Assignment copies from a Canvas feed are dropped. All-day first, then by time.
- Week: 7 columns with an hour grid (8 AM onward visible), colored event blocks with title and time, assignments as small blocks at their due time, today's column header highlighted, current-time line. Right panel: "Due this week · All done · 20 done", grouped by day, struck-through when done.
- Month: grid of weeks, each day with up to 3 items (struck when done) and "N more", "N classes" count of class events, today circled. Right panel: mini month, "Today Dec 5 · 1 event", Due list, Schedule list, Open day.
- Day: one day's timeline with the due list.
- List: agenda by day.
- + Event: Docket event (POST /api/events `{title, startAt, endAt, allDay, location, notes, color}`), or Google when connected.
- Tap an event: event detail (time, calendar, location, description, open link). Tap an assignment or task: its detail.

## Phase 3 feature list (Classes, class page, Grades)

### Classes (app/(app)/courses/page.tsx)
- "Classes" title, "11 this term", Classes | Grades switch.
- One card per active class: color cover, name, term, "N to do", "X% done" (or the grade when graded), progress bar in the class color. Tap opens the class.

### Class page (app/(app)/courses/[courseId]/page.tsx)
- Hero: code badge in the class color, term line, class name, teachers (from /api/courses/:id/people, role teacher) and "N people", actions Syllabus, People, Canvas; color and badge label menu.
- "Right now" brief (lib/class-brief.ts): "One thing is missing, so start there." / "<title> is due <when>, then <title> <when>." / "N more in the next two weeks." / "Nothing due in the next two weeks." / "You're all caught up in this class."
- Stats: Grade (letter, %) or Done (X%, "33 of 35"); Missing (count, "Catch up"/"None"); Due this week (count, "N after that"/"That's all"); Next two weeks (estimated work, busiest day).
- Tabs: Work (missing, coming up by week, earlier/done, your tasks for this class), Updates (announcements and teacher comments), Materials (syllabus, modules, pages, files), Discuss (discussions), Grades, Groups.
- Side: From your teacher (latest announcements, All), Syllabus.
- Grades tab: current grade ("As Canvas shows it"), letter, Set a goal, Try what-if scores, Graded / Waiting for a grade / Missing counts, a note line ("Full marks on everything graded so far."), graded assignments with scores.

### Grades (app/(app)/grades/page.tsx)
- This term | Past classes; Classes | Grades switch.
- Overall: letter, average %, "Average of N classes"; GPA (unweighted 4.0 table, lib/grades.ts gpaPoints); Graded N/M classes; This week: N grades back.
- Report card: each class with latest graded item and %, "Headed for A", or "N of M complete"; expand for every grade; tap to see them.
- Recently graded: name, class, date, %, score/points.
- What if (what-if-dialog.tsx): GET /api/courses/:id/grade-model `{weighted, groups:[{id,name,weight,items:[{id,name,points,score,excused,omit}]}]}`; type scores to see the projected class % and the change; Reset; "Categories are weighted, like Canvas." / "Every point counts the same."; nothing is saved. Maths: lib/grades.ts classPercent.
- Insights, goals, AI estimate, biggest wins, outlook.
