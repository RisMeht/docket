# Layout and motion repair, October 25, 2026, v1.10.3

The user's screenshot showed search text escaping a short pill, a greeting squeezed into several lines, crowded progress/actions, and clipped tabs. An isolated local account reproduced an even more severe case at 1024px: the heading's text column measured 47.95px. This patch retains Docket's approved glass, scenes, colors, typography and rounded controls. The installed taste, Emil design engineering, animation implementation/performance and motion review guidance informed the work; two read-only audits covered layout and animation ownership.

| Before | After | Why |
| --- | --- | --- |
| Search text wraps beyond its fixed-height button | Shrinking/truncated label, fixed icon/shortcut, accessible full label | The button fits its available width |
| Viewport breakpoints put rewards/actions beside a crushed title | Heading uses a named container query; compact content stays in normal flow | Sidebar, zoom/reflow and nested cards reduce usable space |
| Sidebar consumes 268px from 768px upward | Sidebar and bottom navigation switch together at 1024px; launcher/padding follow | Tablet content gets its width back |
| Today reserves 330px for a panel at a 1024px viewport | Two-column layout requires 1088px of content; compact pages stack | Keep the main list readable |
| Calendar detail rail squeezes a seven-day week to about three visible days | Rail requires 720 + 20 + 336 = 1076px of content; ResizeObserver and CSS query agree | Compact event details open in a dialog rather than an invisible rail |
| Up next label shrinks and action crowds the title | Fixed label, ellipsized course, card-sized stacking, safe title wrapping | Keep the task and action readable |
| Trailing tabs clipped by the main scroll area | Horizontal tab viewport, active tab brought into view, native touch scrolling | Every tab remains reachable; mouse pill dragging stays available |
| Glass hover filter jumps because unlayered transitions override utilities | Shared transition includes filter at 160ms | Smooth entry and exit while preserving glass |
| Calendar hover translates/scales its own hit rectangle | Stationary hit box with mouse-only background/rim feedback | Avoid edge leave/re-enter flicker on 20px events |
| Toast root keyframes overwrite Sonner's positioning/swipe transforms | Sonner owns root motion; icon/text keep their own short flourish | Rapid notifications stack and dismiss consistently |
| Blanket dialog child reveal competes with component animation | Surface owns entrance/exit; menu 200/160ms, dialog 280/180ms | Avoid repeated fades and overlapping transform owners |
| Missing-work prompt double-scales shared buttons | Shared press scale is the only owner | Consistent press/release feedback |
| A delayed New task reset can erase a reopened draft | Pending reset cancels on reopen/unmount | Interrupted closing cannot clear new input |
| Rapid number changes layer WAAPI animations; reduced motion misses them | Cancel replaced animations and skip celebration in reduced motion | Avoid competing transforms and respect the user's preference |
| Long menu text and footers can overflow short/narrow windows | Available-height/viewport limits, scrolling, safe text wrapping, wrapping footer | Controls remain reachable |

## Verification

- TypeScript and targeted ESLint pass; all **249 tests in 25 files** pass. No schema changes were needed. The production build passes; the local SQLite Prisma client was restored and dev server restarted.
- Chrome responsive matrix: **1440, 1280, 1100, 1024, 900, 768, 640, 390, 320px**, height 900px. All passed document overflow, heading/card containment, search line containment, reachable Done tab, dialog bounds, rapid close/reopen draft preservation, menu bounds and restored keyboard focus. No page errors in this matrix.
- Five client navigations (Calendar, Inbox, Grades, Notes, Today) preserve a window marker. The main glass ancestor remains fully opaque. Existing arriving-card reveals remain; there is no old-page fade.
- Three rapid task-created toasts exercise real local UI calls. Toast roots have no competing custom transform keyframes. CSS fixture check confirms stable 20px event geometry at its bottom hover edge and a shared filter transition.
- A real rendered 10-minute calendar event with mocked local event data checks hover stability, desktop detail rail, resizing to 1024px and detail dialog, then closing it. No external event or student work was changed.
- Calendar, Inbox, Grades, Notes, Rewards, Settings, Classes and More: screenshots and main/document overflow checks at **1024 and 390px**, 16 page/width combinations. Long unbroken names, course/assignment titles and email addresses were inspected at 1024/390/320px with a short **600px** viewport. Account menus had no horizontal overflow and stayed scrollable within the available height.
- Reduced motion checked at 1440 and 390px: dialog motion is effectively instant, no blanket child animation. Number celebrations explicitly skip WAAPI in reduced motion; existing reduced-motion CSS handles digit strips and press scale.
- Taste inspector: **0 findings** after explicit allowances at 1440/768/390px. Allowed established button/panel shadows and text contrast shadows; hidden odometer strips produce the headline-lines false positive; the inspector's forced pointer events on decorative glass sheen produce the covered-text false positive (screenshots confirm legible titles); the two independent content columns intentionally differ in height. These are not blanket allowances for actual overlap or overflow. All responsive screenshots were visually reviewed, including the repaired 1024px calendar.
- Local evidence is under ignored `.taste-skill/polish-before`, `polish-after`, `polish-qa`, `polish-pages` and `polish-inspect-final`. Fixtures use an isolated local SQLite account, not real student data, and are removed after verification.

Review verdict: approve this focused repair. This covers the observed issues and shared primitives, not a claim that every state of every legacy feature is bug-free. CSS viewport reflow was tested, rather than a native browser-zoom control. Physical iPhone/Safari, Chromebook performance, real school accounts and remaining Canvas coverage still need the checks in `CANVAS-READINESS.md`.
