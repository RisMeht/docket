# Docket project status

Updated Dec 5 2026. Only verified facts go here. Update it when something meaningful changes.

## Branches and releases

- `main` is production (docketplanner.me). Head `cfc803b` "Production: Google sign-in for the Docket phone app".
- `redesign` is the test site (test.docketplanner.me) and shares the production database. Head `8f5df98`.
- Test only, not in production: invite-classmates card (What's New 3.6.5) and phone app v1 in `mobile/`.
- PRs #118 to #127 are merged. Nothing ships to `main` without Rishaan's go-ahead.

## 1. Native app (iOS first, Android too)

Expo SDK 58 app in `mobile/`, branch `claude/project-thread-owcmb6`, PR into `redesign` pending review.

Done and checked:
- Google sign-in in the app (server route live on production), email sign-in and sign-up.
- Redesign after sign-in, using Docket's own look (wallpaper themes, translucent glass cards, theme accent) with native iOS parts only for the tab bar, sheets and segmented controls:
  - Today: What's next card (same ranking as the web), week strip with day picker, week progress, day agenda, Catch up.
  - Assignments: Upcoming, Missing and Done, with search; assignment sheet with status chips, Due, Points and Turn in facts, grade card, instructions with loading and error states, turn in, comments.
  - Calendar: month grid and agenda with homework, tasks, Canvas events and Google Calendar.
  - Classes and Grades: class cards with the next item, grades overview, class page with Work and Grades.
  - Inbox: messages and class updates, threads with replies.
  - You sheet: Automatic, Light and Dark, wallpaper picker (saved to the account, same as Customize), league progress, links to Rewards, Style and Settings on the web.
  - Connect Canvas inside the app (school sign-in in a web view, then Docket's connect script).
- Black screens fixed at the root: the app now follows the Docket light or dark choice instead of the phone's, so sheets match.
- Checked in a web preview at 375, 393 and 440 wide in light and dark, iOS and Android bundles export cleanly, typecheck and lint pass.

Outstanding:
- Install the redesign on Rishaan's iPhone and check it there (free Apple account builds expire after 7 days).
- Android has only a bundle check so far. It needs a real build on a device or emulator.
- Not built natively yet: rewards and style editor, shop, friends, notes, flashcards, push notifications (needs the paid Apple account).
- What's New entry when the app reaches students.

## 2. Google sign-in and backend

- App sign-in uses a PKCE challenge, a 2-minute handoff code and `POST /api/auth/app-exchange`. Live on production.
- Neon free plan: the app refreshes only on launch, pull to refresh, and after 5 minutes in the background. A plan decision is waiting on Rishaan.

## 3. Website

- Terms and Privacy acceptance: work in progress on `claude/project-thread-a434qq`, untested, no PR. Still needs the full text, page styling, What's New and tests. Recommend a lawyer review before production.
- QA still needed on the test site: invite classmates, phone app v1.

## 4. Product Hunt and social

- Docket launched on Product Hunt around Nov 8. The plan is to relaunch with the iPhone app.
- Instagram reel posted Dec 5. TikTok video in review. Instagram link still to add.

## 5. Marketing and creator outreach

- 10 creators emailed Nov 30, no replies yet. Follow-ups are drafted for Dec 7 to 10.
- Backlog, not started: turn on Vercel Analytics and finish Google Search Console verification.

## 6. School TV display

- Digital display slide (1920x1080 JPEG, 50 words). Round 1 was rejected, and the round 2 direction is waiting on Rishaan. Not submitted.

## Backlog (not started)

- Admin: bulk "Give gems" with preview, confirmation and an activity log.
