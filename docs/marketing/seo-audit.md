# Docket SEO audit

December 1, 2026. Repository: `redesign` branch. No search volume or ranking data was available (no Search Console access in this session), so priorities are by search intent and fit, not by invented numbers.

## Technical audit

| Factor | Before | Now |
|---|---|---|
| Indexing | Public pages indexable; app pages blocked in `robots.ts` and redirected to login by `src/proxy.ts`. Google Search Console and IndexNow verification files are served. | Same, plus `/resources`, `/resources/*` and `/creators` are public in the proxy. |
| robots.txt | `allow` listed five paths (harmless, but misleading next to ten guide pages) | `allow: ["/"]` with the same disallow list. |
| XML sitemap | Hand-written list; `/login` included; homepage and signup `lastModified` changed on every crawl | Built from `GUIDES` and `ARTICLES`, so a new page can't be forgotten. Real content dates. `/login` dropped (no search value); resources, articles and creators added. 23 URLs. |
| Canonicals | Set on every page | Unchanged, now set through `pageMeta()` (`src/lib/seo.ts`). |
| Titles and descriptions | Unique per guide page | Unchanged copy; new pages have their own. |
| Open Graph / Twitter | **Every guide page inherited the root openGraph,** so shares showed "Docket: a free planner for Canvas" and `og:url` = homepage | Each page sets its own `og:title`, `og:description`, `og:url`, `og:type` (`article` for guides with published time) and names `/opengraph-image` explicitly, since a page with its own openGraph stops inheriting the file image. Verified in rendered HTML. |
| Structured data | SoftwareApplication + FAQPage on home; SoftwareApplication + BreadcrumbList + FAQPage on guides | Added Article + BreadcrumbList on each article and CollectionPage on `/resources`. Home FAQ grew by three questions. No ratings or review markup (there are no verified reviews). |
| Headings | One `h1` per page, `h2` sections | Same pattern on new pages. |
| Internal links | Homepage footer missed two guides; guide footer missed nothing but had no hub | Homepage footer links every guide, Guides, For creators and the Chrome extension. Landing nav has "Guides". Every guide/article footer links every other guide plus the hub. Each article has a Related box with 2-3 guides and 3 sibling articles, and in-text links to Docket and sibling articles. |
| Image alt text | Present and descriptive on landing and guides | Same. |
| Duplicate content | None found. `/canvas-to-do-list` and `/canvas-planner` overlap a little in wording but target different queries | Articles target informational queries ("how to…") and link to the commercial guide page for the same topic instead of competing with it. |
| URLs | Short, hyphenated, keyword-first | Same pattern: `/resources/see-all-canvas-assignments`. |
| Broken links / redirects | None found in public pages. `/r/CODE` redirects to signup (blocked in robots, correct) | New links checked: every new page returns 200 locally. |
| Core Web Vitals | Not measurable honestly in a headless container | Manual action: check PageSpeed Insights for `/` and one guide on production. The hero film is the largest asset; a poster image and compact phone version already exist. |

## Keyword map (one page per intent)

| Query cluster | Intent | Page |
|---|---|---|
| canvas planner, canvas student planner | Commercial | `/canvas-planner` |
| canvas assignment tracker, canvas to-do list | Commercial | `/canvas-to-do-list` |
| canvas calendar | Commercial | `/canvas-calendar` |
| canvas google calendar | Commercial / how-to | `/canvas-google-calendar` |
| canvas reminders | Commercial | `/canvas-reminders` |
| canvas grade tracker, canvas grade calculator | Commercial | `/canvas-grade-calculator` |
| homework planner, school assignment tracker, best free planner for high school | Commercial | `/homework-planner` |
| mystudylife alternative, student planner alternatives | Comparison | `/mystudylife-alternative` |
| canvas student app alternative, canvas alternative for organizing | Comparison | `/canvas-student-app-alternative` |
| how to see all assignments in canvas | Informational | `/resources/see-all-canvas-assignments` (new) |
| how to organize canvas assignments, stay organized with canvas | Informational | `/resources/organize-canvas-assignments` (new) |
| how to stop missing assignments, canvas notifications | Informational | `/resources/avoid-missing-canvas-assignments` (new) |
| how to organize your school week | Informational | `/resources/organize-your-school-week` (new) |
| what do I need on my final, final grade calculator | Informational | `/resources/final-grade-calculator` (new) |
| best free homework planners for college students, free student productivity apps | Comparison | `/resources/free-homework-planners` (new) |
| student productivity system | Informational | `/resources/student-productivity-system` (new) |

Not created on purpose:
- **"Canvas homework planner"** is the same intent as `/homework-planner` and `/canvas-planner`; a third page would split them.
- **"Student productivity extensions"** needs a real comparison of other extensions to be useful; write it only after testing them by hand.
- **"Canvas-connected planner alternatives"** overlaps `/mystudylife-alternative` and the comparison article.

## Content guidelines for future articles

- Answer the question fully for someone who will never use Docket, then show where Docket helps, once, at the end.
- Describe Canvas as it is, and say "if your school has it turned on" where settings vary.
- Only name Docket features that exist. No statistics without a source.
- One article per question; link to the guide page for the matching product intent.
- Add the article to `ARTICLES` in `src/lib/resources.tsx`; the hub, sitemap and structured data update themselves.

## Manual actions for Rishaan

1. In Google Search Console, submit `https://docketplanner.me/sitemap.xml` again after this ships, and request indexing for `/resources`.
2. Check the Performance report after 4 weeks for which `/resources` pages earn impressions, and expand those.
3. Run PageSpeed Insights on `/` and `/canvas-planner` (phone).
