# 30-day growth plan

December 1-30, 2026. Goal: more students who **connect Canvas and come back**, not just more visits. Holiday break starts mid-to-late December at most schools, so the plan front-loads acquisition into the first two weeks (finals season, when planning pain peaks) and uses the break for setup, content and the new-semester push in January.

## Week 0 (now): turn on measurement

- [ ] Review and merge this PR into `redesign`, check the test site, then ship to production when ready.
- [ ] Enable Vercel Web Analytics and set `NEXT_PUBLIC_MARKETING_ANALYTICS=vercel` (see `analytics-measurement-plan.md`).
- [ ] Resubmit the sitemap in Google Search Console.
- [ ] Write down today's baseline from the admin dashboard: total accounts, connected accounts, weekly active, referrals claimed. Without a baseline nothing later can be judged.

## Week 1 (Dec 1-7): finals-season content and the store

- [ ] Film the 40-second demo (script in `social-content-calendar.md`) and post it to TikTok, Reels and Shorts.
- [ ] Post concepts 1, 2, 3 and 15 ("what do I need on my final" is timely).
- [ ] Update the Chrome Web Store listing: new summary, description, 5 screenshots, fix the support URL, publish extension 1.0.5 (`chrome-web-store.md`).
- [ ] Verify the creator contacts and fill `creator-outreach-tracker.csv`. Find 10 more small student creators with real Canvas evidence.

## Week 2 (Dec 8-14): creators and classmates

- [ ] Send 10 personal creator emails (template in `creator-outreach.md`), each with its own `utm_campaign`.
- [ ] Post concepts 4-8, 12 and 13.
- [ ] Share Docket with your own classes and friends in the way you normally talk to them. Ask 5 students who use it to invite one classmate each with their link.
- [ ] Share `/resources/final-grade-calculator` and `/resources/see-all-canvas-assignments` where they answer a real question (school Discords you're in, r/college and r/highschool threads asking exactly that). One helpful reply, never a drive-by link.

## Week 3 (Dec 15-21): learn from the first wave

- [ ] Send the single follow-up to creators who haven't replied.
- [ ] Read analytics: which sources and pages lead to `signup_completed` and `canvas_connect_success`? Which CTA placements get clicked?
- [ ] Read new feedback. Fix the top onboarding problem first: a student who can't connect never comes back.
- [ ] Post concepts 14, 16-19 (study-with-me and rewards content suit the break).

## Week 4 (Dec 22-30): prepare the January push

- [ ] Write 2 more articles from what students actually asked (for example "How to set up Canvas for a new semester").
- [ ] Batch-film 10 videos for January's first two weeks ("new semester setup", concepts 20-25).
- [ ] Decide on the ambassador pilot (`ambassador-program.md`) and invite 3-5 students for January.
- [ ] Prepare a "new semester" invite moment (see referral ideas below).

## Referral improvements (proposals, not built)

The invite hub already has one-click copy link, copy message and the share sheet, tracked rewards and friend adding. What's missing is *when* students see it.

1. **Invite at a moment of delight, once.** After a student finishes their first full week (or turns something in from Docket), show one gentle line: "Know someone in your classes who'd like this? Send them your link." Dismissable forever.
2. **A share image that shows nothing private.** "My week on Docket" exists (Share my week); make sure the default image hides class names and grades, and add a version that's only the wallpaper, avatar and streak.
3. **Say the real reward plainly** on the Invite page header (whatever the current invite reward is, with numbers from the code).
4. **Track it:** `referral_share_clicked` is now in place; compare with referral claims in the admin Referrals view.

## What to measure at day 30

| Metric | Source |
|---|---|
| Visitors by source / campaign | Vercel Analytics |
| Get Docket click rate per page | `get_docket_clicked` ÷ pageviews |
| Signups and Canvas connections by source | `signup_completed`, `canvas_connect_success` |
| Connected students active 3+ days in their first week | Admin Retention |
| Referral shares and claims | `referral_share_clicked`, admin Referrals |
| Creator replies, tries, feedback, posts | Tracker spreadsheet |
| Search impressions for `/resources` | Search Console |

Don't set numeric targets until the baseline from week 0 exists.
