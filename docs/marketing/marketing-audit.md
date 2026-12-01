# Docket marketing website audit

December 1, 2026. Covers the `redesign` branch, which carries the same landing page as production (`src/app/page.tsx`, `src/components/landing/`). Checked in a browser at 1440×900 and 390×844 (phone).

## The five-second test

A first-time visitor sees: the wordmark, "Log in", "Get Docket free", then the headline **"Your schoolwork, all in order."** with a cycling word, and the line "Assignments, grades and teacher updates from Canvas, sorted into one calm planner. Connect in three clicks."

- **Before this pass:** the headline itself never said Canvas. A student skimming only the big type learned "a planner", not "the planner for my Canvas". The lede fixes that, but only for people who read the second line.
- **Now:** a small pill above the headline reads **"The free student planner for Canvas"**. Free, student and Canvas are all visible in the first second without changing the hero's layout or motion (which Rishaan chose to keep in November).

Verdict: a visitor now understands what Docket is, who it is for and what it costs within five seconds on both desktop and phone.

## 1. What already works

- **A real product film** in a browser frame, right under the CTA, tilting flat as you scroll. It is real Docket, not a mock.
- **One clear primary action.** "Get Docket free" is in the nav, hero, connect section and close. "Watch the film" is a calm secondary.
- **Honest trust lines.** "A student made it", "isn't affiliated with Instructure", token encrypted, disconnect any time.
- **Connect explained visually** with the real three-click demo (`ConnectDemo`), plus the fallback for phones and locked-down Chromebooks.
- **School finder in the close** that pre-fills onboarding, which removes a step from signup.
- **Real screenshots** for Today, Calendar, Grades, Inbox, Turn in and phone, each with descriptive alt text.
- **Ten search landing pages** already exist (Canvas planner, to-do list, calendar, reminders, grade calculator, Google Calendar, themes, homework planner, MyStudyLife alternative, Canvas Student app alternative), each with its own intent and FAQ schema.
- **Mobile layout:** no horizontal scroll on any public page at 390px; CTAs are full-size tap targets; the auth layout respects safe areas.

## 2. What is confusing or weak

| Issue | Why it matters | Status |
|---|---|---|
| Headline doesn't name Canvas | Canvas is the reason to choose Docket | Fixed (eyebrow pill) |
| Newer features invisible: Plan tonight, Focus timer, homework hours, grade predictions, Shop/avatars, leagues and friends | These are what make students stay and talk about it | Fixed in FAQ ("What else can Docket do?"); a visual section is a future option, see below |
| Chrome extension not mentioned anywhere on the site | It's a second acquisition channel and a trust signal | Fixed: FAQ answer plus footer links on every public page |
| No data/privacy answer on the landing | Students and parents ask "what do you do with my data?" | Fixed: FAQ answer, quoted from the privacy policy |
| Two guide pages (MyStudyLife alternative, Canvas Student app alternative) not linked from the homepage | Weaker crawl path and less internal authority | Fixed: footer |
| Guide pages' share cards all said "Docket: a free planner for Canvas" with the homepage URL | Every link shared from a guide looked like the homepage | Fixed (see SEO audit) |
| No helpful content for informational searches ("how to see all Canvas assignments") | Those searches are where students first meet tools | Fixed: `/resources` with seven guides |
| No page for creators | Outreach emails need a link that explains Docket honestly | Fixed: `/creators` |

## 3. What is missing (not invented, so it stays missing)

- **Social proof.** There are no published reviews, user counts or testimonials we can verify, so none were added. When real quotes exist (from the in-app feedback pop-up, with permission), add three short ones with first name and school type only.
- **Chrome Web Store rating.** Only show it once there are real ratings.
- **A "what's new" or changelog page** that is public. Useful for creators and returning visitors.

## 4. Highest acquisition impact

1. **Creator and student videos that link to a tagged URL** (`?utm_source=...`). Docket is visual and the problem is universal to Canvas students. Short-form video is the fastest channel. See `social-content-calendar.md` and `creator-outreach.md`.
2. **Classmate referrals.** Canvas students sit in classes where everyone shares the same pain. The invite hub already exists with copy and share; making it visible at the right moment matters more than adding features. See the referral proposals in `30-day-growth-plan.md`.
3. **Search for Canvas how-to questions,** now covered by `/resources`.
4. **Chrome Web Store listing quality,** see `chrome-web-store.md`.

## 5. Implemented in this pass

- Eyebrow pill in the hero; "Guides" link in the landing nav.
- Three new FAQ answers (what else Docket does, the Chrome extension, data use). They also feed the FAQPage structured data.
- Footer links to every public page, the Chrome extension, Guides and For creators.
- `/resources` hub plus seven articles, `/creators` page.
- Privacy-safe funnel tracking (off until configured), see `analytics-measurement-plan.md`.
- Per-page share metadata, sitemap and structured data, see `seo-audit.md`.

## Recommended next (needs Rishaan's eye, since the landing layout is his call)

- A compact "Your evening, planned" band between the bento and the dark section that shows the real Plan tonight window and the Focus timer. Use real recordings from the existing `scripts/landing-shots` pipeline, never drawn mocks.
- A small "Rewards, if you want them" tile with a real Open Peeps avatar and the League card, so the fun side is visible without making Docket look like a game.

## Mobile conversion readiness

Checked at 390×844 with touch emulation:

| Area | Result |
|---|---|
| Navigation | Wordmark, Log in and Get Docket free fit on one row. Section links hide on phones, which is right. |
| Above the fold | Eyebrow, headline, lede, both buttons and the "Free for students" line fit in the first screen. |
| CTA reach | Primary button is full height and centered; reachable by thumb. |
| Text | Body copy 17-18px, headings scale with `clamp`; no clipped text. |
| Horizontal scroll | None on `/`, `/resources`, an article, `/creators`. |
| Safe areas | The auth and onboarding shells use `env(safe-area-inset-*)`. |
| Formula block in the final-grade article | Was wrapping mid-formula on phones; now scrolls on one line with a smaller size. Fixed. |
| Canvas connection on a phone | Onboarding sends touch devices to the guided video setup (`CanvasTokenGuide`), and the landing says so. The bookmark method doesn't work on phones by nature. |

Not checked here and worth doing on a real phone before a creator push: page load on cellular (the hero film is the heaviest asset; the compact version is served to phones), and the full signup to Canvas connection on iOS Safari with a real school account. Core Web Vitals can't be measured honestly in this headless container, so check PageSpeed Insights or Vercel Speed Insights on production.
