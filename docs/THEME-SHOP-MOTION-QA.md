# Theme collection, Rewards and calm motion, October 25, 2026

## Direction

Rishaan chose **calm Apple-like glass with restrained color** and **personal progress first, with quieter leagues and streaks**. Preserve liquid glass. The earlier flat redesign remains rejected. This pass uses the taste, Emil design engineering, animation, animation performance, review-animations and Apple design skills.

References: [Apple materials](https://developer.apple.com/design/human-interface-guidelines/materials), [Meet Liquid Glass](https://developer.apple.com/videos/play/wwdc2025/219/). Apply their hierarchy and restraint to the web; do not emulate costly per-frame refraction or animate backdrop blur.

## Shipped scope

- Twelve original, editable vector compositions with light and dark artwork: Paper, Linen, Porcelain, Dunes, Lagoon, Moonrise, Ridgeline, Tidal, Cedar, Cove, Observatory and Terraces. Minimal textures, layered landscapes, and more detailed scenes coexist with the established collection. Generators are in `scripts/themes/`; shared asset resolution is in `src/lib/theme-scenes.ts`.
- A quieter neutral glass base and reduced saturation apply across the established collection as well. Existing artwork is retained. Dark accents have separate light text palettes. System contrast/transparency preferences receive solid materials.
- Theme studio has Themes, Layout and Display, searchable theme groups, an actual workspace preview, sticky Done, and browser-local controls for row spacing, panel finish, panel corners and scenery strength. Saved settings apply before paint. Gallery images load near the viewport instead of downloading every theme, size and mode on open.
- Dragon, Dino and Racing leave the main gallery; already active or owned choices remain in Previous unlocks. Four weaker profile icons leave the unowned shop. Existing IDs, files, ownership and locker access remain intact.
- Seven illustrated profile icons (Folio, Botanical, Aperture, Lantern, Atlas, Summit crest, Satellite), five frames (Graphite, Opal, Brushed brass, Porcelain, Sea glass), six new paid scenes and six free scenes. Prices/levels remain checked by the existing server economy.
- Rewards leads with personal progress. Large progress hero appears on Overview, not every shop visit. Streaks move into a quieter Your rhythm section; League remains available after personal collections/badges. The shop has searchable collections, six-item editorial previews with View all, category filtering, larger art, full product previews, clear unlock/equip states and pending feedback. The mystery-box sales pitch is removed from the storefront; existing server records are compatible.
- Theme unlock confirmation is inside the studio. Previously a toast action sat outside Radix's modal boundary and could not be clicked. Rejection keeps the current theme and shows an inline retry message. Preview equip closes only after success and remains open on failure.
- A confirmed submission earns a paper-to-seal receipt with a drawn check, restrained sparks and a short settle. It displays the captured filename/count, word count or URL host. No success appears before Canvas accepts. Upload percentages use actual bytes; sending is indeterminate. Writer and inputs become read-only while sending. Duplicate requests are guarded, and assignment-specific drafts remain protected.

## Motion review

**Verdict: ready for test-site review for this scope.** This is a focused repair and design pass, not a claim that every legacy motion path or Canvas feature has been exhaustively exercised.

| Before | After | Why |
| --- | --- | --- |
| Row border and fill snapped on hover | Border stays fixed; fill transitions over 200ms; geometry stays still | Removes the reproduced outline flash and moving hit targets |
| Dragging a pill changed inset/outset shadow slots | Same rim throughout; small 1.025 vertical scale | CSS can interpolate the same shadow list continuously |
| Page, heading, Up next, flame and number could all enter at once | One low-travel card reveal; headings and ornaments already present; one digit roll | Fewer competing clocks, less frantic motion |
| Late-arriving page content forced stagger settings | Same reveal options for initial and data arrivals | Avoids a second cascading entrance |
| Rewards wrapper and nested cards faded together | No fading glass ancestor; shared reveal recognizes reward surfaces | Prevents the loss and return of backdrop blur |
| Large panels traveled a viewport width | 12px restrained movement; windows 400ms in/320ms out, matched scrim | Calm settle without delaying commands |
| A partially faded scene was promoted to fully opaque on another pick | Each layer keeps its stage; keyed completion discards only covered layers | Rapid changes continue without an opacity snap |
| A fake progress fill crept toward 94% while waiting | Actual upload bytes, then indeterminate sending | Honest feedback during variable network time |
| Success was a small pop, then immediate close | Paper departs, seal arrives, check draws, copy settles, 1400ms receipt hold | A legible, occasional completion moment |

Reduced motion removes receipt travel/sparks, uses a static check and shorter hold, suppresses shared reveals and honors root motion preferences. Command search opens immediately. Decorative movement never owns the surrounding glass opacity. No global `will-change` was added.

## Verification

- TypeScript and targeted ESLint, including new modules.
- 254 unit tests in 26 files, including recovery from invalid saved settings, clamping, self-contained scene artwork, legacy asset compatibility and pre-paint restoration with corrupt display JSON.
- Real Chrome at 1440, 768, 390 and 320px: themes load; display settings persist/reset; theme/shop search recovers; previews fit; no page errors. Actual isolated local purchase and equip, successful theme application, rejected theme purchase does not apply.
- Actual row border and bounding box remain unchanged on hover; background has a transition. Dragged lens shadow is unchanged. Interrupted scene fades retain partial opacity and settle to one layer.
- Main-page matrix at 1024/390px: Calendar, Inbox, Grades, Notes, Rewards, Settings, Classes, More. No document/main horizontal overflow. Long name/email/assignment fixtures checked at 1024/390/320px.
- Nine submission browser cases: link/file/text at desktop and phone, plus reduced-motion phone. Mock Canvas success is released only after checking no receipt yet. One submit request, read-only busy inputs, receipt bounds, cleared drafts and correct writer closure.
- Shared interaction regression: five client sidebar navigations retain a window marker, stable calendar hover, root-owned toast stack, quick close/reopen preserving the new draft, keyboard focus return, narrow tabs and reduced-motion dialogs.
- Taste inspector at 1440/768/390: no findings with documented brand allowances. Glass lighting/shadows are intentional; odometer hidden strips and decorative sheens trigger misleading line/coverage heuristics; independent column heights are intentional. Overflow is never waived.
- All twelve scenes also decoded behind the actual app in light and dark mode (24 combinations); shop category filtering and rejected equip behavior passed.
- Optimized production build passed; SQLite Prisma client restored and local development server restarted. The isolated QA account, rewards rows, tasks, assignments and saved session token were removed after verification.
- Local browser screenshots and submission preview are in ignored `.taste-skill/`. No student submissions, real-account purchases, production data or schema changes.

## Limits and next review

The production build passed. Publish only to `redesign` / `test.docketplanner.me`; production needs a fresh explicit instruction. Existing Canvas readiness limits still apply (`CANVAS-READINESS.md`), including school OAuth activation. This work does not certify million-user capacity or complete Canvas parity. School-device and real touch-hardware review remain useful; headless Chrome does not establish an actual device frame rate.
