# Docket usability pass, October 26, 2026 (v1.13.0)

The user reaffirmed that Docket should be simple, easy to find and use, and visually polished. This pass reduces competing navigation and fixes specific reliability/layout bugs. It preserves the original illustrated landing page and production-paced motion. It does not claim complete Canvas parity or mass-market readiness.

## Changes and rationale

- Shop is a direct desktop sidebar destination and an explicit entry in the phone's More directory. Rewards has three primary sections: Progress, Shop, My collection. Occasional features and settings share a More menu. The current section comes from the URL, so sidebar links, deep links and browser Back agree.
- Shop combines search and its Collection picker in one toolbar, replacing a long scrolling row of collection chips. The balance names gems. Large promotional/deal blocks no longer delay browsing; existing item discounts remain. Preview/Unlock/Equip behavior and ownership checks are retained.
- More is a searchable Explore Docket directory. Its default view has four groups. Everyday destinations already in the app shell and occasional reward pages appear in directory search without adding duplicate default choices. Theme studio is a direct action. Global search keeps six familiar default shortcuts and finds other destinations when typed.
- Glass is concentrated on navigation and overlays, with quieter reading surfaces. The assistant's outer material wrapper and inner surface share their radius, including Soft corners. The inner layer no longer applies a second backdrop filter. Escape closes the assistant and restores launcher focus; its composer has a label and a 16px phone input.
- The original landing characters, headline, feature examples and composition remain. Its theme gallery now has a user-controlled scene and light/dark preview with existing Docket art, labeled sample content and no account changes. No third-party imagery was introduced.
- The Guide header reused a flex row whose fixed-width counters left its title a few pixels wide on phones. It now uses the shared responsive PageHeading and quieter statistics.
- Assignment windows were reading only the stored sync description even though their existing live Canvas request already returns current instructions. They now prefer the current description (including a discussion prompt), preserve the saved copy while unavailable, and distinguish loading/failure/empty data. Retry bypasses HTTP cache. The misleading claim that the teacher omitted instructions was removed. Summaries receive the displayed instructions after the API verifies assignment ownership.
- Files no longer load forever for an extension/no-token response. Rewards, Guides, invites, office hours, files and Insights have recoverable error states rather than misleading emptiness or indefinite skeletons.
- Insights previously omitted overdue work from Missing and undated/overdue work from Still to do. Its summary now reconciles those counts and computes completion against the same total it displays. Hidden assignments are excluded consistently with Today. Analytics also selects only needed fields rather than reading stored descriptions/syllabi.

## Review coverage

All main app routes were inspected in the browser at desktop 1280px and phone 390px: Today, Calendar, Inbox, Grades, Notes, Classes, More, Settings, Activity, Files, Office hours, Insights, Missing, Done, Starred, Hidden, Upcoming, Invites, Guides, and Rewards/Shop. A representative class and assignment window were checked. No horizontal document overflow or application/build error remained in that route matrix. Contact sheets under ignored `.taste-skill/usability-shots/` were visually reviewed; this caught the Guide header and Insights count bugs.

Shop was additionally measured at 320px and 768px with no document overflow. Its Collection picker and item preview were exercised without unlocking/purchasing anything. Rewards query navigation and browser Back returned to the correct section. Searching “shop” finds a page result in global search and a direct link in the phone directory. Five sidebar navigations retained the open assistant, confirming that the shell was preserved. Escape restored focus to Ask Docket.

The assistant's computed outer/inner corner radii both equal 30px, and its inner backdrop filter is none. The phone panel is 374px within a 390px viewport. Saved assignment instructions remain visible when Canvas is unavailable. Six regression cases cover fresh instructions over an empty/stale cache, preserved saved content, explicit removal, discussion prompts and markup-only handouts.

Public review covered the landing page, forgot-password, incomplete reset link, privacy, terms and offline screen at 390px. Login/signup correctly redirected the existing signed-in fixture to Today, so new-account forms were not re-exercised in this batch. The connected fixture likewise cannot re-enter standalone onboarding; its existing guided tutorial was preserved. Admin, developer-only tools and token-specific Family pages were outside this student-facing review.

The theme preview was exercised in light/dark with scene changes at desktop and phone sizes. All temporary tabs were closed and viewport overrides reset. No real Canvas submissions, purchases, shares, emails or school-account mutations were performed.

## Validation and limits

TypeScript, changed-file ESLint and all 298 tests across 29 files pass. Nine new meaningful regression cases cover instruction resolution and Insights reconciliation. The optimized Webpack production build passed, and the local SQLite Prisma client was restored afterward.

The screenshots use an existing local fixture, not the user's live school account. The specific “Handout 13: Intro to 3-D Geo” assignment still needs a school-account check after deployment. This fixes the identified content-selection bug without claiming all possible Canvas content/tool integrations are complete. Physical-device Safari testing remains unverified. Existing Canvas readiness limits remain in `docs/CANVAS-READINESS.md`.

The taste direction draw was “Achromatic ledger”, seed 1172662463. Its emphasis on quiet structure and content was used; the user's explicit glass, illustration, accent and existing-brand requirements override the sheet's generic material/palette prohibitions. Existing original SVG characters and scene images supply all artwork. No new theme template or replacement landing composition was introduced.
