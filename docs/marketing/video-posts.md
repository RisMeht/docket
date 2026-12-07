# Video posts: captions, hashtags, UTM links, schedule

Files: `marketing/videos/01-...mp4` to `10-...mp4` (1080x1920, 30 fps, H.264 + AAC, 15 to 25 s). Every caption says Rishaan built Docket. No fake reviews, no invented numbers.

UTM pattern: `https://docketplanner.me/?utm_source=<platform>&utm_medium=social&utm_campaign=dec26_shorts&utm_content=<video id>`. Docket's analytics already records `utm_source`, `utm_medium` and `utm_campaign` on landing views (`src/lib/marketing-analytics.ts`). `utm_content` is kept in the URL for Vercel/Search Console, but Docket's own analytics doesn't store it yet.

Links in TikTok captions and YouTube Shorts descriptions aren't clickable, so captions say "link in bio" and the URL is the bio link. Use the per-video UTM links in places where links work (YouTube long-form descriptions, Reddit, Discord, email, newsletters).

## Bio links (one per platform)

- TikTok bio: `https://docketplanner.me/?utm_source=tiktok&utm_medium=social&utm_campaign=bio`
- Instagram bio (edit in the IG app): `https://docketplanner.me/?utm_source=instagram&utm_medium=social&utm_campaign=bio`
- YouTube channel links: `https://docketplanner.me/?utm_source=youtube&utm_medium=social&utm_campaign=bio`

## The 10 posts

| # | File | Caption (TikTok / Reels) | Hashtags |
|---|---|---|---|
| 1 | 01-chaos-vs-calm | 6 classes, 6 Canvas pages, no idea what's due. I'm a high schooler and I built Docket so it's all in one list. Free, link in bio. | #studytok #canvas #homework #highschool #studentlife |
| 2 | 02-every-due-date | Every Canvas due date from every class, in one list. I built this because I kept missing stuff. Free for students, link in bio. | #canvas #studytips #college #homework #planner |
| 3 | 03-gems-and-shop | I made my planner pay me gems for doing homework. Check things off, earn gems, spend them on themes and avatar stuff. Built by me, a high school student. | #studytok #productivity #gamification #homework #studentlife |
| 4 | 04-signup-in-seconds | Setting up a planner usually takes forever. Connect Canvas once and every class fills itself in. About a minute. Free, link in bio. | #canvas #studentplanner #backtoschool #college #highschool |
| 5 | 05-built-by-a-student | I'm in high school and I built the planner I wanted: every Canvas assignment, a week calendar, every grade. It's free. | #studytok #buildinpublic #highschool #canvas #studentlife |
| 6 | 06-missing-work | Canvas said MISSING and I had no idea. Now missing work is the first thing I see, and I can turn it in from the same screen. | #canvas #homework #studytips #highschool #college |
| 7 | 07-grade-in-danger | Which class is about to drop a letter? My planner tells me before it happens. Built by a student, free. | #grades #canvas #studytips #finals #studentlife |
| 8 | 08-how-i-start-homework | How I actually start homework: open the next thing, hit Focus, check it off. That's the whole system. | #studywithme #productivity #homework #studytok #focus |
| 9 | 09-week-in-3-seconds | Your whole school week in 3 seconds. Spot the crazy Thursday before it happens. | #canvas #weeklyplanning #studytips #college #highschool |
| 10 | 10-three-things | 3 things I wish Canvas did, so I built them. Docket is free for any school on Canvas. Not made by Instructure. | #canvas #studytok #homework #studentlife #college |

YouTube Shorts titles (under 60 characters, add `#shorts`):
1. 6 classes, 0 idea what's due (so I fixed it) #shorts
2. Every Canvas due date in one list #shorts
3. My planner pays me to do homework #shorts
4. Set up a Canvas planner in a minute #shorts
5. I'm in high school and built my own planner #shorts
6. Canvas said MISSING. Never again. #shorts
7. Which class is about to drop a letter? #shorts
8. How I actually start my homework #shorts
9. Your whole school week in 3 seconds #shorts
10. 3 things I wish Canvas did #shorts

YouTube description for every Short: caption above + `Docket is a free student planner for Canvas, made by a high school student (me). Not affiliated with Instructure. docketplanner.me`

## Per-video UTM links

| # | TikTok | Instagram | YouTube |
|---|---|---|---|
| 1 | `?utm_source=tiktok&utm_medium=social&utm_campaign=dec26_shorts&utm_content=01-chaos-vs-calm` | `?utm_source=instagram&...&utm_content=01-chaos-vs-calm` | `?utm_source=youtube&...&utm_content=01-chaos-vs-calm` |

(Same pattern for 02 to 10: swap `utm_content` for the file name. Prefix with `https://docketplanner.me/`.)

## Schedule (Pacific)

TikTok's scheduler only goes 10 days out, so TikTok is one a day; YouTube and Instagram spread across two weeks. Never more than one video per platform per day, so at most 3 posts a day across all three.

| Date | TikTok 4:30 pm | YouTube Shorts 5:30 pm | Instagram Reels 6:30 pm |
|---|---|---|---|
| Mon Dec 7 | 01 | 01 | 01 |
| Tue Dec 8 | 02 | 02 | 02 |
| Wed Dec 9 | 03 | | |
| Thu Dec 10 | 04 | 03 | 03 |
| Fri Dec 11 | 05 | 04 | 04 |
| Sat Dec 12 | 06 | 05 | 05 |
| Sun Dec 13 | 07 | | |
| Mon Dec 14 | 08 | 06 | 06 |
| Tue Dec 15 | 09 | 07 | 07 |
| Wed Dec 16 | 10 | | |
| Thu Dec 17 | | 08 | 08 |
| Fri Dec 18 | | 09 | 09 |
| Sun Dec 20 | | 10 | 10 |

What actually got scheduled is in `SENT-LOG.md`.
