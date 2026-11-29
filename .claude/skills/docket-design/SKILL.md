---
name: docket-design
description: Docket's Liquid Glass design system and design bar. Load before designing, building or reviewing any Docket screen, component, pop-up, animation or theme.
---

# Docket design

1. Read `docs/DESIGN-SYSTEM.md` in full. It defines the four layers (scene, content, chrome, overlay), the material for each, elevation, radii, type, spacing, motion and pop-ups, plus the components in `src/components/ui/`.
2. Tokens and materials live in `src/styles/liquid-glass.css`. Springs and motion presets live in `src/lib/motion.ts`. Use them. Don't redefine `.glass` or hand-roll shadows, blur or backgrounds.
3. Load the craft skills that fit the task: `apple-design` (springs, materials, sheets, type), `emil-design-eng` (whether and how to animate), `make-interfaces-feel-better` (details: radii, alignment, shadows, numbers), `frontend-design` (avoiding templated layouts, UI copy).
4. Hold every change to Docket's values: seamless and calm, Apple design language, beautiful purposeful motion, organized and never overwhelming, polished rather than "vibe coded", and never repeating what Canvas does wrong. Copy is plain, sentence case, no em dashes.
5. Before a PR, run the checklist in section 9 of the doc: screenshots at 1440 and 390, light and dark, and in `data-perf="lite"` (Chromebooks).
