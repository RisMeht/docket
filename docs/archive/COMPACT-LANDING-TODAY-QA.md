# Compact sidebar, Today filter and landing (v1.18.0)

Historical record: the filter, illustrated HTML hero and scroll-driven theme carousel were rejected and replaced in v1.19. See `REAL-RECORDING-PAGE-REVIEW-QA.md` for the current implementation.

## Direction

Looked at the current notion.com and linear.app pages in a real browser: Notion's friendly typography/illustration and large product storytelling, Linear's clear editorial chapters and prominent product interface. Used Docket's own art and interface content. Kept the preferred illustrated cycling headline; no external brand assets or fabricated endorsements.

The later user clarification explicitly authorizes a broader landing overhaul and rejects the compressed screenshot slideshow. The hero now uses `hero-tour.tsx`: a live-rendered, automatic product animation with native text and graphics. It opens an assignment, introduces a PDF, shows sending and confirmation, closes, checks off the work, and displays a receipt. This is an illustrative HTML animation, not a recording of a live Canvas submission. It sends no requests. Existing MP4/render source are retained as historical assets but are not used by the hero.

## Changes

- Desktop nav/footer rows 44 → 36px; classes 36 → 32px. Labels 14 → 13px, nav icons 18 → 17px. Full long class list and customizable shortcuts/order/width remain. More and Settings stay at the bottom. Mobile navigation targets were not shrunk.
- Today task-list class filter includes all classes and Personal tasks. It applies to Week, Next, Later, Everything, Missing and Done. Empty date groups disappear; Clear filter resets. Summary and reminders stay global, explicitly labeled while filtering. All-class data is never mutated. Course options include classes without assignments.
- Themes now form a wide scroll-driven carousel, with adjacent previews visible. Reduced motion uses a native horizontal rail. No click is needed to reveal the four scenes.
- Larger illustrated daily-list/plan scene, offset submission scene, full actual Calendar sample capture, asymmetric Inbox/assistant pair and grades strip. Quieter nav; smaller statement copy/scale. Content and actions stay available without interacting with demos.
- Hero animation respects reduced motion (static completed scene), footer pause, document visibility and viewport visibility. Cursor and modal use transform/opacity; no per-frame React updates or new polling. Caption/sample disclosure and accessible description identify the demo.

## Validation

- 332 tests / 31 files pass, including four new tests covering personal/class work, empty groups and preserving source data for global counts.
- TypeScript and changed-file ESLint pass. Production webpack build passes; SQLite Prisma client restored afterward. An initial parallel TypeScript check raced generated type cleanup during build; serial post-build check passed.
- Local signed-in sample fixture: English filter shows four English missing assignments; Done retains the filter; Clear restores all; Personal tasks produces correct empty state; global missing summary remains 27. No real student assignment was changed/submitted.
- Browser: Today → Calendar → Inbox → Rewards → More → Today routes render, no captured console errors. Browser read-only performance API was unavailable, so the historical marker/time-origin reload assertion was not performed.
- Main sidebar rows measured 36px. Phone Today at 390px has no document overflow; full mobile navigation remains.
- Landing sections inspected at 1280, 390 and 320px. At 320 all changed feature headings are at most two lines, no document overflow. Narrow headings/illustration placement adjusted after review. Hero's completed scene visibly renders at 390px with a legible receipt. Original FAQ stays clickable.

Proof: ignored `.taste-skill/compact-landing/`. Browser screenshots/equivalent geometry checks were used; the separate skill inspector driver was not run. No physical-phone/Safari certification or real Canvas submission is claimed. Test deployment only; production unchanged.
