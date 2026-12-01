# Chrome Web Store listing review

Listing: https://chromewebstore.google.com/detail/docket-for-canvas/gnedehiafaiehaocmnhbmhpkmocdejeb (read December 1, 2026).

## What it shows now

- Title "Docket for Canvas", category Education, version 1.0.4 (the repo is at 1.0.5, so an update is waiting to be published), updated November 10, 2026.
- 3 users, no ratings. About 2 screenshots, no video.
- Summary: "Brings your Canvas classes and assignments into Docket, the free student planner, using your Canvas sign-in. No token needed."
- Description: clear bullets (whole week, turn in, what-if grades, reminders, own tasks, backgrounds and rewards), "Free, with no ads, and your data is never sold", "Made by a student. Not affiliated with Instructure."
- Privacy: declares "Website content", not sold, not used for unrelated purposes. Links the privacy policy.
- No developer name shown; support link resolves oddly (`chromewebstore.google.com/docketplanner.me`).

## Problems

1. **The first line is about the extension's mechanism, not the student's benefit.** Store search results show the summary; "brings classes into Docket" assumes you know Docket.
2. **It doesn't say what to do first.** Someone who installs from the store has no account yet.
3. **Two screenshots and no video** for a visual product.
4. **The support URL looks broken.** Set it to `https://docketplanner.me` (or a help page) in the developer dashboard.
5. **Newer features missing:** Plan tonight, Focus timer, homework hours, grade estimates, leagues and friends.

## Proposed listing copy

**Summary (132 characters max):**
> Every Canvas assignment, due date and grade in one free student planner. Connects with your Canvas sign-in, no token needed.

**Description:**
> Docket is a free planner for students whose school uses Canvas. It puts every class's assignments, due dates, grades and teacher announcements in one calm place, so you always know what's next.
>
> How to start
> 1. Install Docket for Canvas.
> 2. Make a free account at docketplanner.me.
> 3. Open Canvas while signed in. Docket brings in your classes and keeps them in sync.
>
> What you get
> • Your whole week: every class's work in one list, soonest first, with what's missing at the top
> • Plan tonight: pick tonight's work and see when you'll finish
> • Focus timer and a count of how many hours of homework the week holds
> • Turn work in: files, text, links and recordings go straight to Canvas
> • Grades: what-if scores and an estimate of where each grade is heading
> • Reminders before things are due, plus new grades and teacher messages
> • Your own tasks on the same calendar as your assignments
> • Optional fun: backgrounds, dark mode, streaks, a weekly league with friends and an avatar shop
>
> Privacy
> Docket only uses your data to run Docket for you. No ads, never sold, never shared for marketing. Disconnect or delete your account any time.
>
> Made by a high-school student. Not affiliated with Instructure, the maker of Canvas.

Check the step-3 wording against what the extension actually does on first install before publishing.

## Screenshots to produce (1280×800, real data from the QA account)

1. Today with a full week, headline overlay: "Every Canvas class. One list."
2. Plan tonight window open: "Plan tonight in 30 seconds."
3. Grades with a what-if score: "Know what you need on the final."
4. Calendar week view: "Your week, at a glance."
5. Turn-in window sending a file: "Turn in without opening Canvas."

Use the seeded QA account (`scripts/landing-shots/film-seed.ts`), never a real student's Canvas.

## Demo video (30-45 s, link to YouTube)

Reuse the social demo script in `social-content-calendar.md`: Canvas Dashboard clutter (3 s), open Docket Today (5 s), Plan tonight (8 s), what-if grade (8 s), turn in (6 s), end card "Free at docketplanner.me" (3 s).

## Ratings

Don't ask for ratings in bulk or offer anything for them (that breaks store policy). After a student has used Docket for a week, a single, skippable in-app line ("Like Docket? A rating on the Chrome Web Store helps other students find it") is fine.
