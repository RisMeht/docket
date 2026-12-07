# Reddit drafts (for Rishaan to post)

Claude couldn't post or even read Reddit tonight: Claude in Chrome blocks reddit.com and the web fetcher is blocked too. So these are drafts, and the rules column is **what to check**, not verified rules. Open each sub's sidebar and "Rules" before posting; if self-promotion is banned or limited to a weekly thread, use the thread or skip the sub.

Ground rules for every post:
- Say you built it, in the first two lines.
- One post per sub, at least a day apart, and reply to every comment for the first two hours.
- Comment helpfully in that sub for a few days first if your account is new there.
- Never ask friends to upvote (vote manipulation gets the domain banned site-wide).
- Links: `https://docketplanner.me/?utm_source=reddit&utm_medium=community&utm_campaign=<sub>`

## Order and what to check

| Sub | Check before posting | Post |
|---|---|---|
| r/SideProject | Usually welcomes "I built X" posts | A |
| r/alphaandbetausers | Built for asking for testers | A (shorter) |
| r/canvas (the LMS sub, not the art one: check it's about Instructure Canvas) | Tool posts may need mod approval | B |
| r/HighSchool | Strict on promo; look for a weekly "self-promotion" or "resources" thread | C, in the thread |
| r/college | Often bans promo outright; if so, only answer "how do I keep track of assignments" threads, with disclosure | D (reply) |
| r/GetStudying | Mods have asked promoters to use modmail first | Modmail asking if a free student tool post is OK, then B |
| r/studytips | Check the self-promo rule | D (reply) |
| r/apstudents | Usually no promo; replies only, and only when someone asks for a planner | D (reply) |
| r/InternetIsBeautiful | Needs a site that's useful without signing up; Docket needs Canvas, so probably **skip** | skip |
| Your own school's subreddit or Discord | Ask a mod first | C |

## A: r/SideProject

**Title:** I'm in high school and built a free Canvas planner because I kept missing assignments

I'm a high school student. My school uses Canvas, and every class posts work in its own place, so I'd find out something was due when it showed up as Missing.

So I built Docket (docketplanner.me). You connect your school's Canvas and it pulls every class's assignments, due dates and grades into one list and a calendar. Missing work is at the top. You can add your own tasks, turn work in to Canvas, try what-if grades, and there's an optional streak/gems system because I needed a reason to open it every day.

Stack: Next.js, Postgres on Neon, Vercel. It's free and has no ads, and I'm not selling data.

Things I'd love feedback on:
- Does the landing page make sense if you've never used Canvas?
- What would make you open a planner every day?

Happy to answer anything about building it while in school.

## B: r/canvas / r/GetStudying

**Title:** I made a free planner that puts every Canvas assignment in one list (student-built, feedback welcome)

Disclosure first: I built this. I'm a high school student and it's a side project, free, no ads.

Problem it solves: Canvas organizes everything by class, so checking what's due means clicking through every course, the To Do list and the Calendar. Docket reads your Canvas and shows every assignment from every class in one list, soonest first, with missing work at the top. There's also a week/month calendar (syncs to Google Calendar), grades with what-if scores, and you can turn work in from it.

It's at docketplanner.me. If your school blocks third-party access to Canvas, it won't work. I'd like to know if that happens to you.

What do you wish Canvas did differently?

## C: r/HighSchool (only in an allowed thread)

I'm a high school student who built a free planner for schools on Canvas. It puts every class's homework in one list and marks what's missing. Also has streaks and gems if that motivates you. docketplanner.me. Not trying to sell anything, it's free. Would love feedback from people at other schools.

## D: reply template (only when someone asks how to track Canvas assignments)

A few free options, roughly from least to most setup:
1. Canvas's own To Do list on the Dashboard (only shows a few items).
2. Calendar > Calendar Feed, then add that link to Google Calendar. Slow to refresh, but every due date shows up.
3. A planner that reads Canvas for you. Full disclosure: I built one (Docket, free, docketplanner.me) because option 1 kept missing stuff for me.

I also wrote a longer guide comparing the built-in ways: https://docketplanner.me/resources/see-all-canvas-assignments?utm_source=reddit&utm_medium=community&utm_campaign=reply
