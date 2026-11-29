# Docket Liquid Glass design system

Version 2, Nov 29 2026. Source of truth: `src/styles/liquid-glass.css` (tokens, materials, type, motion), `src/lib/motion.ts` (springs for Motion), and `src/components/ui/*` (components). Read this before building any screen.

## What Docket should feel like

Rishaan's bar for every change:

- Seamless, calm UX. Nothing overwhelming. One clear primary action per view.
- Apple design language: the layering, materials, type and motion of iOS 26 and macOS Tahoe.
- Beautiful, purposeful animation that answers what the person did.
- Extremely organized. Group things that belong together, and put less on screen.
- Polished, not "vibe coded slop". Every spacing, radius and duration below is a choice you can defend.
- Never repeat what Canvas does wrong: walls of links, raw data with no meaning, "no average yet", notification floods, dates you can't trust.
- Plain copy in sentence case, with no em dashes.

## Skills to load

These are in `.claude/skills/`. Load the ones that fit before you design:

| Skill | Use it for |
| --- | --- |
| `docket-design` | Always first. Points to this doc and the checklist below. |
| `apple-design` (Emil Kowalski) | Springs, gestures, sheets, materials, typography, reduced motion. |
| `emil-design-eng` (Emil Kowalski) | Whether to animate at all, easing and duration choices, component feel. |
| `choreograph`, `animation-performance` (Emil Kowalski) | Several things moving together, and dropped frames. |
| `make-interfaces-feel-better` (Jakub Krehel) | Concentric radii, optical alignment, shadows, tabular numbers, hit areas. |
| `frontend-design` (Anthropic) | Avoiding generic, templated layouts, and writing UI copy. |

## 1. Layers and materials

Docket has four layers. Each has exactly one material, and you pick the layer, not the look.

| Layer | What lives there | Class | Material |
| --- | --- | --- | --- |
| Scene | The theme picture | (themes own it) | Never blurred or washed. |
| Content | Cards, lists, anything you read | `.glass` or `<Card>` | Regular glass: frosted, quiet rim, small shadow. |
| Chrome | Sidebar, top bar, phone tab bar | `.glass.material-chrome`, `.mobile-tabbar` | Chrome glass: clearest, strongest blur, full lit rim. |
| Overlay | Windows, sheets, menus, popovers, search, tooltips | `.dialog-surface`, popper `.glass`, `.lg-overlay` | Thick glass: most opaque, deepest shadow, materializes in. |

Rules:

- Never put glass on glass. A `.glass` inside another `.glass` automatically turns into a platter (no blur, no rim). If you want a region inside a card, use `<Card material="platter">` or `bg-[var(--lg-fill-platter)]`.
- Every piece of text sits on glass, never straight on the scene. For a short label on the scene use `.glass-lite` (no live blur, cheap).
- Controls: `.glass-control` for secondary buttons and chips, `.glass-tint` for the one primary action, `.glass-field` for inputs and wells. Inside a card a control drops its own blur automatically.
- Customize (the Glass sliders) and themes feed the material through `--material-*` and `--theme-tint`. Don't hard-code `rgba(255,255,255,.x)` backgrounds on surfaces. Use the fills below so every theme and preference works.
- Many students use Chromebooks, which get `html[data-perf="lite"]` (no live blur on cards). Check your screen in lite mode too: it must still look intentional.

Fill tokens: `--lg-fill-chrome`, `--lg-fill-regular`, `--lg-fill-thick`, `--lg-fill-control`, `--lg-fill-well`, `--lg-fill-platter`.
Edges: `--lg-rim`, `--lg-rim-soft`, `--lg-hairline`, `--lg-hairline-strong`, `--lg-separator` (or `.lg-separator`).

## 2. Elevation

Shadows are layered and low-alpha. Use the token for the layer, never a one-off `shadow-[...]`.

| Token | Use |
| --- | --- |
| `--lg-shadow-1` | Controls, chips |
| `--lg-shadow-2` | Content cards |
| `--lg-shadow-3` | Chrome |
| `--lg-shadow-4` | Windows, menus, search |
| `--lg-shadow-accent` | The primary button only |

Borders are for structure (separators, selection, focus), not for faking depth.

## 3. Radii

Concentric: an outer radius equals the inner radius plus the padding between them. A card with `--r-lg` (20px) and 12px padding holds controls of about 8px to 10px, or full pills.

| Token | px | Typical use |
| --- | --- | --- |
| `--r-xs` | 6 | Tiny tags, kbd |
| `--r-sm` | 10 | Inputs in dense rows, tooltips |
| `--r-md` | 14 | Rows, inner tiles, platters |
| `--r-lg` | 20 | Cards |
| `--r-xl` | 26 | Large cards, the sidebar |
| `--r-2xl` | 32 | Windows and sheets |
| `--r-full` | | Buttons, segmented controls, pills |

The old `--radius-sm/md/lg/xl` tokens now point at these. Customize's "Soft corners" shrinks them all together.

## 4. Type

San Francisco on Apple devices (with real optical sizes), Inter elsewhere. Size, weight, leading and tracking move together: large type tightens, small type opens up.

| Class | Size / leading | Weight | Use |
| --- | --- | --- | --- |
| `.t-large-title` | 32 / 1.12 | 700 | One per page, the page's own heading |
| `.t-title1` | 26 / 1.15 | 700 | Hero numbers and titles |
| `.t-title2` | 21 / 1.2 | 650 | Window titles, section heroes |
| `.t-title3` | 18 / 1.25 | 600 | Card titles that lead a page |
| `.t-headline` | 15 / 1.35 | 600 | Card titles, row titles that matter |
| `.t-body` | 15 / 1.5 | 400 | Reading text |
| `.t-callout` | 14 / 1.45 | 400 | Descriptions, secondary reading |
| `.t-subhead` | 13 / 1.4 | 500, muted | Metadata lines |
| `.t-footnote` | 12 / 1.35 | 400, muted | Hints, timestamps |
| `.t-caption` | 11 / 1.3 | 500, subtle | Tiny labels |

Also `.t-num` (tabular figures, for anything that changes) and `.t-rounded` (SF Rounded, for big friendly numbers like streaks and stats).

Don'ts: no ALL CAPS labels, no eyebrow label over every heading, no one-word color accents in headlines, no `→` tacked onto every button.

## 5. Spacing

4pt grid: `--s-1` 4, `--s-2` 8, `--s-3` 12, `--s-4` 16, `--s-5` 20, `--s-6` 24, `--s-8` 32, `--s-10` 40, `--s-12` 48, `--s-16` 64. Tailwind's default scale is the same grid, so `p-4`, `gap-3` are fine. Card padding is 16 to 20px on desktop and 14 to 16px on phones. Space between cards is 12 to 16px. Space between page sections is 24 to 32px.

## 6. Motion

Docket moves like iOS: things respond on press, move on springs, can be interrupted, and leave the way they came.

Springs:

| Use | Motion (`src/lib/motion.ts`) | CSS |
| --- | --- | --- |
| Default (windows, pills, layout) | `SPRING.default` (bounce 0, 0.4s) | `var(--m-spring-dur) var(--m-spring)` |
| Small frequent changes | `SPRING.snappy` (bounce 0, 0.26s) | `var(--m-quick) var(--m-ease-out)` |
| Sheets and drawers | `SPRING.sheet` (bounce 0.14) | `var(--m-sheet) var(--m-spring)` |
| After a flick or drag only | `SPRING.momentum` (bounce 0.22) | `var(--m-spring-bounce)` |

Presets: `MATERIALIZE` (glass that appears: opacity, scale and blur together), `ICON_SWAP` (one icon becoming another), `EXPAND` (rows opening and closing). CSS: `.lg-materialize`.

Rules:

- Press feedback is instant: buttons scale to 0.96 on pointer-down (handled globally by `.ui-button`, `.glass-tint`, `.glass-control`). Don't add your own.
- Tailwind transitions default to 160ms on Docket's ease-out (`--default-transition-*` in globals.css), and `ease-out`/`ease-in-out` are the strong curves. Tailwind's `active:scale-*` and `hover:scale-*` use the CSS `scale` property, so a custom `transition-[...]` list must name `scale` (naming only `transform` leaves the press snapping).
- Windows rise 8px and grow from .96, turning solid in about 110ms, and leave in 180ms. Tooltips drift 3px away from their trigger. All pop-up motion lives in one block in globals.css ("Pop-ups: one family").
- Page switches keep glass solid and settle only the words inside each card: a 4px rise and fade, 20ms a row for the first three rows, done in under 300ms.
- Menus and popovers grow from .95 at their trigger on the default spring. Panels (`variant="panel"`) slide from the right on desktop and rise as a solid sheet on phones; they never zoom like windows.
- Exits are shorter and quieter than entrances (`--m-exit`, 180ms).
- Menus and popovers grow from their trigger. Windows rise from 0.94 and settle. Sheets slide from their edge and leave the same way.
- Never animate from `scale(0)`. Never `transition: all`. Animate `transform`, `opacity` and `filter`.
- Never fade, filter, mask or clip an element that has glass inside it: that switches off the glass's blur until the animation ends. Fade the glass itself, or give the wrapper `.lg-fade` and animate `--lg-fade` (Motion: `initial={{ "--lg-fade": 0 }}`). `npm run test:glass` (with the dev server running) fails on any frame that breaks this.
- Don't fade-and-slide every section on page load. One orchestrated moment per page at most.
- No animation on things people do many times a minute (typing, hovering rows, keyboard shortcuts).
- `prefers-reduced-motion` gets short cross-fades, not nothing. The system classes already handle this.

## 7. Pop-ups

Every window, sheet, menu and popover goes through `src/components/ui/dialog.tsx`, `dropdown-menu.tsx`, `popover.tsx`, `select.tsx` and `tooltip.tsx`, so they share one material and one motion. Don't build a custom overlay with its own backdrop.

- A window (`<DialogContent>`) is for a focused task, with a dimmed, lightly blurred scrim.
- A panel (`<DialogContent variant="panel">`) is for settings you want to see applied live. No scrim. On phones it becomes a bottom sheet.
- Titles use `DialogTitle` (t-title2) and one sentence of `DialogDescription`. Put the primary action last in `DialogFooter`.
- Don't stack pop-ups at launch. One announcement at a time, and never over a tour.

### On phones (under 768px)

Pop-ups are built for the iPhone first, including the installed Home Screen app where the page draws under the status bar and Dynamic Island. `src/styles/mobile.css` owns this.

- Every window becomes a **sheet** by default: it rises from the bottom, can grow up to just under the status bar (never under the Dynamic Island), sits on top of the keyboard, shows a grabber and closes with a swipe down. Choose another presentation with the `phone` prop: `phone="full"` for editors and viewers that cover the screen (content stays inside the safe areas), `phone="top"` for search. Don't give a window `top-*`, `h-dvh` or `100dvh` sizes for phones; the sheet geometry ignores them on purpose.
- A swipe only dismisses when everything under the finger is scrolled to the top, and it closes through Escape, so a window that refuses Escape (unsaved work) springs back. Mark anything that drags on its own with `data-no-sheet-drag`.
- Menus, popovers, selects and tooltips get safe-area collision padding from `popperPadding()` (`src/lib/safe-area.ts`), so they flip or shrink before the status bar or home indicator.
- Use the tokens, not raw `env()`: `--sat --sab --sal --sar` (safe areas), `--app-h` (the visible height, keyboard excluded), `--kb` (keyboard height), `--sheet-lift` (gap under a sheet). `html[data-standalone]` marks the Home Screen app and `html[data-keyboard]` an open keyboard. `ViewportSync` keeps `--app-h` and `--kb` live.
- Anything custom and fixed (a full-screen layer, a tour card) pads its top by `var(--sat)` and its bottom by `var(--sab)`.

## 8. Components

| Component | File | Notes |
| --- | --- | --- |
| `Button` | `ui/button.tsx` | `primary` (tinted glass, one per view), `secondary`, `ghost`, `danger`, `link`. Sizes `sm`, `md`, `lg`, `icon`. |
| `Card` | `ui/card.tsx` | `material="content"` default, `"chrome"`, `"platter"`. |
| `GroupedList`, `GroupedRow`, `IconTile` | `ui/grouped-list.tsx` | Settings-style inset groups. Rows take `icon`, `title`, `subtitle`, `detail`, `trailing`, `href` or `onClick`. |
| `Stat` | `ui/stat.tsx` | A number with a short label. Rounded, tabular figures. |
| `SegmentedControl` | `ui/segmented-control.tsx` | 2 to 5 views. For more, use `Tabs`. |
| `Tabs` | `ui/tabs.tsx` | Page-level sections with a sliding indicator. |
| `Dialog*` | `ui/dialog.tsx` | See Pop-ups. |
| `Switch`, `Checkbox`, `Input`, `Select` | `ui/*` | Wells and tinted glass, already themed. |
| `Badge` | `ui/badge.tsx` | Status only. Don't badge everything. |

CSS helpers: `.lg-separator`, `.lg-hit` (40px tap target on small icon buttons), `.lg-skeleton` (loading), `.lg-section-title`.

## 9. Checklist before you open a PR

1. Screenshot the screen at 1440px and 390px, light and dark, and once with `data-perf="lite"`.
2. Is there one obvious primary action? Could anything be removed or folded behind a "More"?
3. Every text sits on glass, every surface uses a tier from section 1, every shadow a token from section 2.
4. Radii are concentric, numbers use `.t-num`, headings use the type classes.
5. Every animation answers an action, uses a spring or `--m-*` token, and has a reduced-motion fallback.
6. Copy is plain, specific and in sentence case. No em dashes.

## Ownership

`src/styles/liquid-glass.css` is the one owner of glass, elevation, radii, type and motion. Themes (`src/styles/themes.css`) set accents, `--theme-tint` and the scene, and nothing about the material. Page CSS can style its own layout and colors, and should use these tokens rather than redefine `.glass`.
