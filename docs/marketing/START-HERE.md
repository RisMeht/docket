# Start here (morning of Dec 7, 2026)

Overnight growth push for Docket. Everything I did outside the repo is in `SENT-LOG.md`, one row per action with a link. Nothing was paid for, no new accounts were made, no passwords were typed, and no email went to Docket users.

## Ship this

- Branch `web/growth-overnight`, merged into `test` and pushed. The code is commit `5926cbe` (4 landing pages + 8 guides). The docs and What's new 3.7.1 are `e89c2cc`; the merge into test is `b81079b`.
- Check the pages on test.docketplanner.me (list in HANDOFF.md), then merge `test` into `main` yourself. I didn't touch `main`.
- Until it's on production, the new pages aren't in the live sitemap, and Google and Bing can't find them.

## Do these today (15 minutes)

1. **TikTok:** open the app, then Profile > menu > Scheduled. You should see 10 posts, Dec 7 to Dec 16 at 4:30 pm. TikTok's website doesn't list scheduled posts, so I couldn't confirm 01, 02 and 03 (scheduled before I started watching the network) or 07 and 10 (no confirmation captured). If one is missing, upload it from `marketing/videos/`; captions are in `video-posts.md`.
2. **Gmail signature:** your rishaandesigns signature starts with **"Hi User, Thanks, Rishaan"** above the logo and phone number. It went into every new email. I removed it from all 40 drafts, but fix it in Gmail > Settings > Signature so it stops coming back.
3. **Show HN:** https://news.ycombinator.com/item?id=50794117. Reply to every comment, kindly and briefly. Your account has 1 karma, so reach may be small. Don't ask anyone to upvote: HN detects it and kills the post.
4. **First creator emails:** Gmail > label "Docket outreach" has 40 drafts. Each one names one of their real videos, picked from the title. I didn't watch any of them, so skim the video before you send. Some say "I believe your school uses Canvas": delete that line if you can't confirm it. Send 5 to 8 a day, not all 40 at once.

## What worked

| What | Where it stands |
|---|---|
| 10 vertical videos (real app footage, CC0 music, honest captions) | Built; in `marketing/videos/` |
| YouTube Shorts @rishaanbuilds | 10 scheduled, Dec 7 to Dec 20, 5:30 pm |
| TikTok @docketplanner | 10 scheduled, Dec 7 to Dec 16, 4:30 pm, "Your brand" disclosure on (check in the app, see above) |
| Instagram Reels @docketplanner.me | 10 scheduled in Meta Business Suite, Dec 7 to Dec 20, 6:30 pm, all verified |
| Creator outreach | 40 Gmail drafts (not sent), adults with public business emails from their own channel pages, none already in the tracker, each one different. List in `creator-drafts.md` |
| Show HN | Posted, says you're the high school student who built it |
| Indie Hackers | Product page live: https://www.indiehackers.com/product/docket-3 |
| Bing Webmaster | Imported docketplanner.me and its sitemap from Search Console (read-only access). Sitemap processing |
| Google Search Console | Already fine: sitemap read Dec 7, 23 pages, Success |
| SEO | 4 landing pages + 8 guides (`5926cbe`) |
| Drafts for you | `reddit-drafts.md`, `teacher-counselor-drafts.md` |

## What I skipped, and why

| Where | Why |
|---|---|
| Reddit | Claude in Chrome and the web fetcher both block reddit.com. Drafts are ready, with what to check in each sub's rules first |
| Product Hunt | Launched in Nov. PH allows one relaunch after about 6 months *and* a big update, like the iPhone app. Don't relaunch yet |
| Indie Hackers post | New accounts can't post until they've left some comments (or pay for IH+). Comment on a few posts this week, then post the build story |
| BetaList | Only paid plans now ($39 and up). Your draft is saved at betalist.com/submissions/208407 |
| AlternativeTo | Already submitted Nov 11, waiting in the free queue (26 days so far). Priority review costs $15, so I didn't buy it |
| Uneed | Already in the free line, launching in 137 days |
| Microlaunch | Paid plans only |
| Peerlist | Your project page is complete, but launching needs ID verification, which I don't do. Verify and launch it yourself on a Monday |
| SaaSHub | Not signed in, and it would need a new account |
| Launching Next | The free form has a bot-check question, and I don't answer those. It's a 2-minute form for you: copy is in `GROWTH_LISTINGS.md`, then pick "A side project" and "$0" |
| Teacher-creator emails | Their emails weren't public in plain text, so no drafts. Template 5 in `teacher-counselor-drafts.md` |
| Invite link and share card | They already existed (3.6.5 "Bring a classmate"), so nothing new was built |

## A bug I found

The **mobile Week calendar** overlaps text when a day has more than one item. I saw it at phone width on Calendar > Week while recording. It isn't fixed.

## Top 10 next steps

1. Merge `test` into `main` after checking the 4 new pages and 8 guides, so Google and Bing can find them. Then click **Request indexing** for each new URL in Search Console.
2. Do the 4 "today" items above: check TikTok, fix the signature, answer HN, send the first creator drafts.
3. Fix the mobile Week calendar overlap. It shows up in screen recordings people will make.
4. Reddit: post A in r/SideProject first. One sub a day, after checking the rules. Reply to every comment for two hours.
5. Ask your own teachers, your counselor and the library/tech staff at Nueva, using `teacher-counselor-drafts.md` 1 to 3. These are the warmest leads you have.
6. Follow up once with creators after a week (`creator-drafts.md` has the line). Update `creator-outreach-tracker.csv` as replies come in.
7. Leave 3 to 5 real comments on Indie Hackers, then post the build story so the post unlocks.
8. Peerlist: get verified and launch on a Monday. Launching Next: send the 2-minute form.
9. Watch which video does best on each platform after the first week. Make two more like the winner. The edit script lived in a temporary folder, so ask Claude to rebuild it from `video-posts.md` and `LICENSES.md`.
10. Email Common Sense Education and submit to EdSurge and EdTech Impact (`GROWTH_LISTINGS.md` > Education directories). Teachers trust those, and they're free.
