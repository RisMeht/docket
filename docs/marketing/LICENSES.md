# Licenses for marketing assets (Dec 2026 videos)

Everything in `marketing/videos/` (the 10 vertical videos made on 2026-12-07) uses only the assets below.

| Asset | Where it's from | License | Notes |
|---|---|---|---|
| Music beds `calm-c`, `bright-g`, `soft-d` | Generated tonight with ffmpeg's `aevalsrc` (sine chords, an arpeggio, a synthesized kick and noise hat) by `scratchpad/vid/music.py` | Original work, no third-party samples. Rishaan owns it, and it can be treated as CC0. | No samples, loops or library music. |
| Inter typeface (400/600/700/800) | `@fontsource/inter@5.1.1` (npm) | SIL Open Font License 1.1 | Used only to render the caption and end-card images. |
| Docket app icon | `src/app/icon.svg` in this repo | Docket's own asset | Used as is, not redrawn. |
| App footage | Recorded from the local dev server (`localhost:3007`) with a temporary demo student (`seedtest-video@example.com`, all rows `seedtest-` prefixed, deleted after) | Docket's own UI | Sample names (Maya Chen, classes and assignments) are made up. No real student data. |
| "Notification pile" scene (video 01) | HTML cards rendered by `scratchpad/vid/cards.mjs` | Original | Generic cards with class names. No Canvas or Instructure UI or logos. |
| ffmpeg binary | `ffmpeg-static@5.2.0` | GPL (tool only, not distributed with the videos) | Used to render. |

Not used: stock footage, stock photos, platform "trending sounds", other people's music, Canvas/Instructure logos or screenshots.

If you add a TikTok or Instagram sound in the app, use only the platform's commercial-use library ("Commercial Music Library" on TikTok, the "royalty-free" sounds in TikTok Studio, or Instagram's business-safe audio), because @docketplanner posts promote a product.
