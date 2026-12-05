# Phone app vs website parity checklist

Spec: the website at phone width (`redesign`). App: `mobile/` (Expo). Status per item:
WORKING (native, real API), PARTIAL (differs), MISSING. Updated as items are fixed; "FIXED" marks
items done in this pass and checked on the simulator.

## Shared causes (fix first)
- [FIXED] Default theme: app used Horizon, website Bloom.
- [FIXED] Christmas mode (on by default Dec 1 to Jan 4): village background and red accent.
- [BROKEN] Search field icon draws black in dark mode.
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
- MISSING Notifications bell panel (bell opens Inbox)

### Assignment
- WORKING Class, title, status pills, star, mark done, instructions, grade, plan fields
- PARTIAL Facts (web adds Opens, Closes, Attempts, File types, Group work, Peer review, Late policy)
- PARTIAL Attachments open in a browser sheet; "Hide from Today" wording
- MISSING Text size, AI Summarize, Focus on this, Do it tonight, Take notes, AI grade estimate
- PARTIAL Turn in: missing recording, writer, photos to PDF, not open / closed / discussion states, "needs a submission" prompt
- PARTIAL Comments and history (attempt history, delete comment); rubric before grading
- MISSING Peer reviews

### Task
- WORKING Title, notes, status, priority, star, class, list, due shortcuts, repeat, estimate, reminder, steps (AI), links, delete
- PARTIAL Due shortcuts (Tonight, This weekend, Next weekend), focus timer inline
- MISSING Per-step time and reorder, Duplicate

### Calendar
- FIXED Views: Day / Week / Month / List, List by default like the website
- MISSING Filters, removed events, due panel, plan tray, planner tools, Google event creation
- PARTIAL Event detail (mark done, colour); create wording

### Inbox
- FIXED One feed like the website: All, Unread, Announcements, Comments, Messages, Discussions; search; read state shared with the website
- MISSING Starred and Sent folders, Updates digest, archive / delete / star, drafts, like / follow / edit post
- WORKING Threads, reply, compose, announcements and discussions

### Classes and class page
- FIXED Class cards like the website: cover art, code, term, to do, missing, % done or grade; Past classes
- PARTIAL Tabs (web: Work, Updates, Materials, Discuss, Groups, Grades)
- MISSING Updates, Discuss, Groups tabs; class search; offline; class label and colour editor; "Right now"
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
