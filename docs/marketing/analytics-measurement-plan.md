# Analytics and acquisition measurement plan

December 1, 2026.

## What exists today

- **No marketing analytics provider** was configured: no Google Analytics, PostHog, Plausible or `@vercel/analytics` in the code or `package.json`.
- **Docket's own product analytics** (admin Analytics, Watch, Retention) record signed-in activity in the database: signups, `UserActivityDay`, page opens as totals, Canvas connections and sync status. These already answer "account created", "Canvas connected", "returning user" and "first meaningful use" without any new tracking.
- **Referrals** are tracked in the database already: `/r/CODE` sets a cookie, signup claims it, and `/api/admin/referrals` shows who invited whom.

## What was added

`src/lib/marketing-analytics.ts` and `src/components/marketing/marketing-analytics.tsx`:

- **Off by default.** Nothing loads unless `NEXT_PUBLIC_MARKETING_ANALYTICS=vercel` is set.
- **Provider:** Vercel Web Analytics, loaded without a new dependency (the documented `/_vercel/insights/script.js` script). It is cookieless and needs no consent banner in most places.
- **Only on public pages:** landing, guides, resources, creators, signup/login and onboarding. The signed-in app is never page-tracked.
- **URLs are scrubbed:** pageviews keep only `utm_*` parameters. Referral codes, `?school=` and everything else are dropped.
- **Event properties are whitelisted** (`placement`, `page`, `method`, `source`, `medium`, `campaign`) and must be short plain labels. Anything with `@` or a long number is dropped. Unit tests: `src/lib/marketing-analytics.test.ts`.
- **First-touch UTM** is kept in sessionStorage for the visit, so `signup_completed` carries the creator or post that brought the student.

### Events

| Funnel step | Event | Where it fires | Properties |
|---|---|---|---|
| 1. Website visit | pageview | Every public page | path with UTM only |
| 2. Landing engagement | `landing_page_view` | Home, guides, resources, articles, creators | page |
| 3. Get Docket click | `get_docket_clicked` | Every "Get Docket free" / "Connect my Canvas" button (`data-track`) | placement (nav, hero, connect, close_finder, header, guide_hero, guide_close) |
| | `resource_cta_clicked` | Article closing CTA | placement |
| | `extension_install_clicked` | Chrome extension links | placement |
| 4. Account creation | `signup_started` | Signup page opened | |
| | `signup_completed` | Email signup succeeded | method=email |
| 5. Canvas connection started | `canvas_connect_started` | Onboarding enters "connecting" | method (quick, paste…) |
| 6. Canvas connection successful | `canvas_connect_success` | Onboarding reaches "done" | method |
| 7. First meaningful use | (database) | Admin Retention / Watch | |
| 8. Referral share | `referral_share_clicked` | Invite hub: copy link, copy message, share sheet | method |
| 9. Returning user | (database) | `UserActivityDay` in admin Retention | |

Not tracked as marketing events on purpose: `first_assignment_viewed` (it would mean instrumenting the signed-in app; the database already shows first use), Google sign-up completion (it finishes on a server redirect; count it from the database), anything with a grade, assignment, class, school, Canvas URL, email or name.

## UTM convention

`https://docketplanner.me/?utm_source=<platform>&utm_medium=<type>&utm_campaign=<name>`

| Use | source | medium | campaign |
|---|---|---|---|
| Your TikTok bio | tiktok | social | bio |
| Your TikTok video | tiktok | social | short-07-canvas-pain |
| A creator's video | youtube / tiktok / instagram | creator | creator-handle |
| Ambassador at a school | ambassador | referral | school-short-name (no full school names if under 18) |
| Reddit post | reddit | community | subreddit-name |
| Chrome Web Store link | chrome-web-store | store | listing |

Lowercase, hyphens, no personal names of minors. Make a short link (any link shortener) for spoken or on-screen CTAs.

## Setup Rishaan needs to do

1. In Vercel, open the Docket project, then **Analytics**, and enable **Web Analytics**.
2. Add the environment variable `NEXT_PUBLIC_MARKETING_ANALYTICS=vercel` for Production (and Preview if you want test-site data) and redeploy.
3. **Custom events** (everything except pageviews) need a Vercel plan that includes them (Pro or above at the time of writing; check Vercel's current pricing). On Hobby you still get pageviews, referrers and UTM breakdowns.
4. If you'd rather use another provider later, only `track()` and the script loader need to change.

## Weekly review (15 minutes)

1. Visitors by source and campaign (Vercel).
2. `get_docket_clicked` ÷ visitors per page: which pages convert.
3. `signup_completed` and `canvas_connect_success` by source.
4. Database: new accounts, connected accounts, students active 3+ days in their first week, referrals claimed.
5. Write down one change to try next week.
