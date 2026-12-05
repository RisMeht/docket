# Phone app vs website parity checklist

Spec: the website at phone width (`redesign`). App: `mobile/` (Expo). Status per item:
WORKING (native, real API), PARTIAL (differs), MISSING. Updated as items are fixed; "FIXED" marks
items done in this pass and checked on the simulator.

## Shared causes (fix first)
- [FIXED] Default theme: app used Horizon, website Bloom.
- [FIXED] Christmas mode (on by default Dec 1 to Jan 4): village background and red accent.
- [BROKEN] Search field icon draws black in dark mode.
- [BROKEN] Tabs: website phone tabs are Today, Calendar, Inbox, Classes, More. App has Assignments instead of More.
- [BROKEN] Class names: website uses the friendly name ("Computer Vision"), app shows the full Canvas name in places.
- [BROKEN] Wording differs from the website on many screens (headings, empty states, buttons).
- [CHECK] Black text / black screens with a forced light or dark theme and custom accents.

## Screens

### Today
- PARTIAL Eyebrow date (no "· N days to Christmas"); greeting (no Merry Christmas / Happy New Year variants)
- MISSING Stats: N due today, N missing, Xh of work
- PARTIAL Catch up (web: one-at-a-time focus sheet; app: short list)
- MISSING Plan tonight / Plan tomorrow and Today's plan panel (`/api/plan`)
- WORKING What's next (Turn in, Done, another suggestion). MISSING its Ask and companion
- PARTIAL Week / Next / All / Missing / Done tabs card (app has a different layout)
- PARTIAL Missing grouped by class + "Your tasks · Past their date"; "You're done for the week"
- PARTIAL Starred and "From your teachers" panels
- MISSING Notifications bell panel (app bell opens Inbox)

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
- PARTIAL Views (web Day / Week / Month / List, phone default List)
- MISSING Filters, removed events, due panel, plan tray, planner tools, Google event creation
- PARTIAL Event detail (mark done, colour); create wording

### Inbox
- PARTIAL Folders (web: Unread, Announcements, Comments, Messages, Discussions, Updates, Starred)
- MISSING Comments feed, Canvas updates feed, archive / delete / star, drafts, like / follow / edit post
- WORKING Threads, reply, compose, announcements and discussions

### Classes and class page
- WORKING Class cards. MISSING Past classes
- PARTIAL Tabs (web: Work, Updates, Materials, Discuss, Groups, Grades)
- MISSING Updates, Discuss, Groups tabs; class search; offline; class label and colour editor; "Right now"
- PARTIAL Grades tab (trend, what do I need, outcomes, AI estimate)

### Grades
- PARTIAL Average (GPA, lowest, graded count, this week)
- MISSING Outlook, goal, Past classes, AI outlook, What-if dialog

### More
- MISSING More tab and its tiles (Missing, Starred, Notes, Grades)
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
