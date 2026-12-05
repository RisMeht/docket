# Phone app vs website parity checklist

Spec: the website at phone width (`redesign`). App: `mobile/` (Expo). Status per item:
WORKING (native, real API), PARTIAL (differs), MISSING. Updated as items are fixed; "FIXED" marks
items done in this pass and checked on the simulator.

## Shared causes (fix first)
- [FIXED] Default theme: app used Horizon, website Bloom.
- [FIXED] Christmas mode (on by default Dec 1 to Jan 4): village background and red accent.
- [FIXED] Search field icon and glass in dark mode (stray glass mark on Today's top bar removed; Calendar, Inbox, Classes, More, assignments and Lists search checked in dark).
- [FIXED] Tabs: Today, Calendar, Inbox, Classes, More, like the website. The More tab is a port of /more.
- [FIXED] Class names: friendly name where the website uses it (What's next, Inbox, Catch up, Plan); full name on Classes cards, like the website.
- [FIXED on Today, Classes, Inbox, More, Catch up, Plan] Wording copied from the website. Other screens still to check.
- [FIXED] Picked tabs and segments drew near-black in dark mode; new `selected` theme colour.

## Screens

### Today
- FIXED Top bar (search, bell, account), Canvas sync failing banner with Try again and Fix
- FIXED Eyebrow "· N days to Christmas", holiday greetings, streak flame
- FIXED Stats: N due today, N missing, Xh of work (the website's workload maths)
- FIXED Catch up: one at a time (Open it, Done / Turned in, Won't do, Skip), as a sheet
- FIXED Plan tonight (pick, timeline, finish by, breaks, move to tomorrow) and Plan tomorrow (wrap up, plan); Today's plan panel; saved to `/api/plan`
- FIXED What's next: website lib shared as-is, Focus, Turn it in / Open, another suggestion, why, Then. MISSING Ask and companion
- FIXED Week / Next / All / Missing / Done card with day headers, Week of, No due date, Missing by class, "You're done for the week"
- FIXED Starred and "From your teachers" panels; New task button
- FIXED Notifications bell panel: New / Earlier, grades folded, attention card, Mark all read, settings; unread badge on the bell

### Assignment
- FIXED Class chip, title, fact line, Mark done, "This needs a submission", journey track, star, Hide from Today, Open in Canvas, Share
- FIXED Facts live from Canvas: Opens, Closes, Attempts, File types, Group work, Peer review, Late penalty, Late policy, files
- FIXED Inline links open natively (Canvas files, pages, assignments, announcements, classes); "Hide from Today" wording
- FIXED Text size, Summarize, Focus on this, Do it tonight, Take notes, private notes, time it'll take, work on it. MISSING AI grade estimate
- FIXED Turn in states: per-type buttons, Submit again, Turned in, Not open / Closed with reason, Quiz, discussion, on Canvas, excused, nothing to hand in. PARTIAL recording, writer, photos to PDF
- FIXED Comments (reply, delete yours, links), attempt history, rubric before and after grading
- MISSING Peer reviews

### Task
- WORKING Title, notes, status, priority, star, class, list, due shortcuts, repeat, estimate, reminder, steps (AI), links, delete
- PARTIAL Due shortcuts (Tonight, This weekend, Next weekend), focus timer inline
- MISSING Per-step time and reorder, Duplicate

### Calendar
- FIXED Views: Day / Week / Month / List, List by default like the website
- FIXED Show menu (kinds, Finished work, each linked calendar, where assignments go, Show everything; remembered), Due this week panel, planned work on the calendar. MISSING removed events, plan tray, planner tools, Google event creation
- PARTIAL Event detail (mark done, colour); create wording

### Inbox
- FIXED One feed like the website: All, Unread, Announcements, Comments, Messages, Discussions; search; read state shared with the website
- FIXED Starred, Sent and Archived folders; star, archive, delete; like, follow, edit and delete your posts. MISSING Updates digest, drafts
- WORKING Threads, reply, compose, announcements and discussions

### Classes and class page
- FIXED Class cards like the website: cover art, code, term, to do, missing, % done or grade; Past classes
- FIXED Tabs: Work, Updates, Discuss, Groups (group page: people, announcements, discussions, pages, files, message group), Grades, Modules, Pages, Files, People, Syllabus
- MISSING class search; offline; class label and colour editor; "Right now"
- PARTIAL Grades tab (trend, what do I need, outcomes, AI estimate)

### Grades
- PARTIAL Average (GPA, lowest, graded count, this week)
- MISSING Outlook, goal, Past classes, AI outlook, What-if dialog

### More
- FIXED More tab like the website: profile and Canvas status, Missing / Starred / Notes / Grades tiles, Rewards, Your work, School, Docket, Help groups
- MISSING Recent activity, Office hours, Canvas Groups, What's new, Guides, Take the tour
- PARTIAL My files (web: your Canvas files), Customize, Settings split, Insights metrics

### Rewards
- WORKING Start, shop buy / wear / wishlist, league, friends basics, invite basics
- PARTIAL Progress home (level gifts replaced the Daily box on the web)
- MISSING Edit look avatar editor, Awards tab, Holidays / Advent / snow, Guides, Rewards settings, XP history
- MISSING Friends chat, send gems, buddy streaks, name search; invite QR, leaderboards, claim

### Settings
- MISSING Search, family view, quiet hours, Canvas read-only and disconnect, phone push (no expo-notifications), What's new, Rewards section
- PARTIAL Email, time zone picker, Google Calendar (opens the website), workspaces, help

### Other pages
- WORKING Notes, Flashcards basics, Hidden, Starred, Upcoming, Done
- MISSING Flashcards study all / paste / AI in editor; Activity; Office hours; Groups; Search / Ask Docket; Customize extras (photo wallpaper, glass, layout, effects); Focus sounds and time logging

### Opens the website instead of a native screen
- Google Calendar connect, direct-login Canvas schools, Canvas help guide, forgot password, Android delete account
- Attachments, class files, Open in Canvas, submitted files (in-app browser sheet)
