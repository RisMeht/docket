# Calm motion, October 26, 2026

> Historical v1.11.2 experiment. The user rejected this pacing as too slow. Superseded by `PRODUCTION-MOTION-QA.md`; preserve its lifecycle fixes, not these timing values.

The user repeatedly found the previous motion too fast and jumpy. This release deliberately overrides the animation skills' usual fast UI budgets. Preserve this slower preference in later work.

## Motion contract

`src/lib/motion.ts` is the source for CSS custom properties (rendered on the root), Motion transitions, WAAPI reveals and exit cleanup timing. Easing is the standard symmetric `cubic-bezier(.42,0,.58,1)`: movement is spread over the transition, rather than completing most of its travel in the first 100ms.

| Interaction | Duration | Treatment |
| --- | --- | --- |
| Window open / close | 680 / 520ms | Opacity and 0.995–1 scale, no bounce |
| Menu open / close | 440 / 360ms | Trigger origin, tiny scale, gradual fade |
| Page arrival | 680ms | Individual surfaces, 6px travel, partly visible first frame |
| Content / selection / layout | 600ms | One gentle transition, small travel |
| Hover / tooltip feedback | 240ms | Gradual shading, stationary hit targets |
| Confirmed submission | 720ms check, 1200ms confirmation hold | Keeps form height, then coordinated automatic close |

No artificial network or navigation delays were added. Notes document switching and the command palette keep their immediate behavior. System reduced motion removes spatial movement from shared reveals and gives window/menu transitions a 1ms lifecycle.

## Audited problems and fixes

| Problem | Change |
| --- | --- |
| Strong ease-out curves settle almost immediately despite their nominal duration | Shared symmetric easing and genuinely longer durations across user-facing panels and controls |
| Different inline pill, Today-tab and assignment-window clocks bypass shared styles | Removed short overrides; CSS, Motion and WAAPI use shared tokens |
| CSS keyframe restarts jump when opening/closing is reversed | Dialog and anchored-menu visual motion uses retargetable CSS transitions and `@starting-style` |
| Radix must retain closed portals until the visual exit finishes | A nonvisual registered custom-property animation supplies the lifecycle event; it does not animate an ancestor's opacity or the backdrop filter |
| Planning dialog unmounted immediately; Quick Add cleared its form at 180ms | Retain the planning session while closed; reset it only on the next open. Defer Quick Add reset through the shared exit and cancel it on reopen |
| Completing work removed its parent row after a hardcoded 320ms | Submission, assignment and task completion cleanup uses the actual shared exit duration with a frame margin |
| Assistant had a springing large-scale panel, blurred text and multiple child entrances | Restrained panel transform; one reply arrival; static nested actions and welcome content |
| Mobile Inbox Back hid its exiting parent | Retain the detail lane through `onExitComplete`; smaller travel |
| Discussion dialog content disappeared when its selection cleared | Keep the last selected content throughout the exit |
| Writer instructions disappeared and instantly reclaimed a column | Retained, clipped grid track smoothly closes/restores the instructions lane |
| Calendar and Theme Studio section changes lacked shared motion | Surface-level reveals; gentler mini-month, details and selection transitions |
| A Today group faded an ancestor containing glass | Transform-only group arrival; no parent opacity or delayed exit clock |
| List settling ended before the longer collapse | Pointer settling follows the shared layout duration |

The original illustrated landing structure is preserved. Its existing motion follows the gentler curve; its explicit interactive previews and slow theme strip remain.

## Verification

Local isolated SQLite QA account, mocked Canvas submit/upload responses. No real student submission, unlock or production data write.

- Browser frame sampling at 1440px and 390px: dialogs are still early in their 680ms entrance at 120ms (roughly 6–8% opacity); 520ms exits remain attached and visibly fading at 220–250ms.
- Rapid close/reopen continues from the current opacity, preserves the draft and does not restart from zero or jump to fully open.
- Planning windows retain their full content through closing and detach afterwards.
- Account menu uses 440ms entry, retains its 360ms exit and detaches afterwards.
- The same checks at 390px with reduced motion: shared window/menu duration is 1ms and no spatial reveal.
- Nine link/file/text submission cases across desktop, phone and reduced motion: no success before HTTP success, single request, protected drafts while sending, unchanged assignment-window height, confirmation fits, cleared confirmed draft, writer/assignment close automatically.
- Confirmed submission refreshes the status, fully leaves Missing and appears under Done.
- All eight main app pages at 1024px and 390px: no document/content horizontal overflow or browser errors. Worst-case names/titles checked by the existing page fixture.
- Shared-shell regression: nine widths (320–1440px), keyboard-reachable tabs, reopen/reset behavior, menu bounds/focus, five sidebar transitions retaining a client marker, stationary Calendar hover hitbox, gradual glass filter shading and three real local task toasts with one animation owner.
- Optimized production build passes; local SQLite Prisma client regenerated and dev server restarted afterwards.
- TypeScript, changed-file ESLint and all 254 existing tests (26 files) pass; ESLint retains two pre-existing unused-variable warnings in Inbox.

Scratch evidence is ignored under `.taste-skill/slow-motion`, `.taste-skill/submission-motion` and the `slow-*.log` files. The recorded submission preview is approximately 3.35 seconds. These are Chrome browser checks, not a physical iPhone/Safari performance certification.

Deployment goes to the `redesign` test branch only. Production promotion still requires the user's explicit instruction.
