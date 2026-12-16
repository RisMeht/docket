# Motion audit (Phase 4, Dec 16 2026)

One system, set in `src/styles/liquid-glass.css` (`--m-*`), `src/lib/motion.ts` (springs for
framer-motion) and the surface rules in `globals.css` / `styles/mobile.css`:

| Surface | Opens | Closes | Notes |
|---|---|---|---|
| Window (desktop dialog) | fade 110ms + rise 8px on the 520ms spring | fade + 4px drop, **together**, 150ms ease-out; dim follows 30ms behind (180ms total) | no scale: the CSS optimizer drops `scale` next to `transform` in these rules |
| Phone sheet (vaul) | slide up from fully off screen, 500ms `(.32,.72,0,1)` | slide to **fully off screen**, 380ms, dim on the same time | `--initial-transform` covers the sheet, the home-bar lift, the keyboard and the shadow |
| Phone sheet (non-vaul) and phone menus | same as vaul | same full exit, 300ms; dim matches | `use-sheet-drag.ts` throw also leaves fully and keeps the solid fill |
| Menu / popover (anchored) | fade 90ms + scale .95→1 spring | fade 110ms + scale .97, 130ms | grows from its button |
| Toast | scale .9→1 spring + fade | scale .94 + fade, 180ms ease-out | sonner, `.docket-toast` |
| Tooltip | fade + 3px toward its side | fade 140ms | |
| Lists (Today rows, Focus rail, chips) | fade + 6–8px, `SPRING.default` | quick fade (collapse for rows) | `layout="position"` only; reduced motion = fade only |
| Reduced motion | everything cross-fades in place | | sheets 160ms fade; windows/menus opacity only |

## What was wrong and what changed
1. **iPhone sheets hung at the bottom, then flashed.** vaul's close slides to `100%`, but the
   sheet sits above the home bar (`--sheet-lift`, ~22px on a notched phone) or the keyboard. So it
   stopped with its top edge and shadow still on screen and sat there until the 500ms animation
   ended, then vanished on unmount. WebKit trace (393×852): before, 18→8px still showing from
   ~300ms to 700ms; after, fully off screen by ~300ms, nothing on screen when it unmounts.
   Same fix for non-vaul sheets and phone menus (`100% + 24/32px` → the full distance).
2. **A thrown sheet changed material mid-flight.** The drag swaps live blur for a solid fill; on
   release it switched back to blur while flying away. It now keeps the fill until it's gone.
3. **Windows (Report a glitch, etc.) jumped, then faded.** The closing rule left `transform` out of
   its transition list, so the window dropped 4px on its first frame, then faded, and the dim held
   at full for ~80ms and then dropped: three separate steps. Now one motion: fade and drop on the
   same curve, dim right behind.
4. Phone menu dim now leaves on the sheet's curve and time (was 260ms vs 300ms).

## How to check
`node scripts/perf/sheet-motion.mjs http://localhost:3000 <label> webkit phone|desktop` samples
every frame of a close in real WebKit (sheet top edge, dim, transform) and saves screenshots to
`perf-artifacts/motion/<label>/`. `report.json` has `visibleAtUnmount` (should be 0).

Not done: the iOS Simulator run (needs a signed-in account in Simulator Safari). Check on a real
iPhone: open any sheet (Report a glitch from More), close it with the X, tap outside, and swipe it
down hard and gently.
