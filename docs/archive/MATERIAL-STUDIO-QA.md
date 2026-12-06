# Adjustable glass materials, v1.12.0

The user asked for more customization and a more polished Apple/Notion-inspired design, retaining Docket's liquid glass. The original landing composition and production-paced motion remain intact.

## What changed

Theme Studio has Themes, Glass, Layout and Display. The Glass tab contains Clear, Balanced, Soft and Focus presets, plus transparency, blur, reflections, shadow depth, tint and tint strength. Tint can be neutral, warm, cool, the current accent or any custom hex color. Glass and display have independent resets.

The editor is a stable, roomy sheet with live scene/material previews. Desktop keeps a larger preview alongside the controls; narrow-screen markup includes a compact 104px preview. Its labels, values, help and native keyboard-operable ranges remain readable. Frosted mode disables the transparency and blur controls and explains how to enable them.

Materials have a hierarchy: navigation and floating chrome are lighter; reading panels retain at least 86% backing opacity. Blur is applied only to floating chrome, overlays and previews, not repeated assignment cards. Static lighting and shadows vary with the chosen finish. Maximum blur is 28px; the existing lite performance mode, reduced transparency and increased contrast remove backdrop filtering.

Shared settings normalization is in `src/lib/display-settings.ts`. Older four-field preferences retain their density, finish, corners and background strength while receiving defaults for new fields. Numeric values are bounded; tints accept only known choices or six-digit hex colors. The same self-contained functions run before paint and after hydration, avoiding material flashes. Keep these functions free of external closure dependencies because the optimized pre-paint script serializes them.

Preferences remain browser-local and synchronize through storage events between open Docket tabs. No account schema, network polling, subscription, paid item or Canvas behavior was added. The account menu now says Theme studio; Docket's assistant guide names the actual tabs and explains that glass controls must be adjusted in the browser.

## Verification

- Direct browser inspection of the studio in light and dark, with Clear, Balanced, Soft and Focus. Screenshots reviewed for hierarchy, readable controls and no desktop overlap.
- Computed CSS confirms actual surface changes: Clear uses 0.68 opacity and 12px backdrop blur in the preview; Soft uses 24px blur; Focus removes filtering and makes panels solid. Shadow/reflection values track their preset values.
- Transparency supports keyboard adjustment to the bounded maximum. Custom color input accepts a hex color, updates the control and marks the finish Custom.
- Frosted mode visibly disables transparency and blur, with help text. The other open local Docket tab receives the material change as well.
- Saved opacity, blur, lighting and material mode survive a reload. Test material/brightness choices were restored to the observed local choices after inspection; no task, assignment, unlock or school data was changed.
- Four new meaningful tests cover legacy migration, invalid/extreme values and unsafe CSS input, custom-color/preset persistence, and equivalent pre-paint/hydrated variables. All **289 tests across 27 files**, TypeScript and changed-file ESLint pass in the shared checkout.
- The optimized Webpack build completed successfully in the shared checkout after these source changes. Its generated signup HTML contains the new bootstrap. `.taste-skill/verify-material-bootstrap.cjs` executes that actual compiled bootstrap in a DOM stub and verifies exact custom tint, opacity, blur, reflection and dark mode. The local SQLite Prisma client was restored after the build.
- A test run overlapping another chat's build briefly saw the generated Postgres client against SQLite. Rerunning after client restoration passed; no schema or database migration was needed.

Responsive verification: the in-app browser rendered the studio at 390×844. The dialog measured 358×740 at x16/y52 with no horizontal overflow; the compact live preview, tabs, scrollable controls and fixed Done footer were visually checked without overlap. The Chrome viewport override had not applied, so the in-app browser supplied the phone-size check. Temporary overrides were reset and QA tabs closed. Physical-device Safari testing remains unverified.

The parallel AI-routing work was committed separately as `aec154c`. This design batch retains it and subsequent AI follow-ups in its history and changes only materials, studio UI, its assistant help text, tests and release documentation. Deploy to `redesign` / `test.docketplanner.me`; do not promote production without the user's instruction.
