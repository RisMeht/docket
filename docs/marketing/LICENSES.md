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

# Videos v3 (2026-12-08, `marketing/videos-v3/`)

## Music (Pixabay Music)
License for every track: **Pixabay Content License** (https://pixabay.com/service/license-summary/): free for commercial use, no attribution needed, can be modified and combined into new works. Prohibited: selling the track by itself, misleading use, using it as a trademark. Checked on 2026-12-08. Every track below is **not Content ID registered** on its Pixabay page (the page's "Content ID Registered" flag is absent), so YouTube/Meta claims are unlikely; the 75% of popular Pixabay tracks that *are* registered were skipped on purpose. Files are in `marketing/videos-v3/music/` (gitignored).

| File | Title | Artist (Pixabay user) | URL | Notes |
|---|---|---|---|---|
| barcelona.mp3 | Pop - Barcelona | vibemode | https://pixabay.com/music/pop-pop-barcelona-545899/ | Pop with vocals, 106 bpm |
| rise-and-shine.mp3 | Rise and Shine | u_qg1h4k0xe8 | https://pixabay.com/music/pop-rise-and-shine-203779/ | Upbeat pop, female vocals, 124 bpm |
| lucky-girl.mp3 | Lucky Girl | alanajordan | https://pixabay.com/music/pop-lucky-girl-298336/ | Catchy pop, female vocals, bright synths |
| happy-hiphop.mp3 | Happy Advertising Hip-Hop (Magic Moments) | BombinSound | https://pixabay.com/music/old-school-hip-hop-happy-advertising-hip-hop-magic-moments-628139/ | Hip-hop drums + vocal samples, 94 bpm |
| trap-beat.mp3 | Trap - Trap Beat | BombinSound | https://pixabay.com/music/trap-trap-trap-beat-514138/ | Trap, 808s |
| high-speed-phonk.mp3 | kawaiiwork - High Speed (Phonk) | kawaiiwork | https://pixabay.com/music/upbeat-kawaiiwork-high-speed-phonk-250413/ | Drift phonk, 130 bpm |
| brazilian-phonk.mp3 | Brazilian Phonk | Sub_Clair | https://pixabay.com/music/phonk-brazilian-phonk-571897/ | Phonk / funk, 130 bpm |
| darkside.mp3 | darkside - rally house | kawaiiwork | https://pixabay.com/music/upbeat-darkside-rally-house-410400/ | Phonk/house, rap chops |
| indie-pop.mp3 | Indie Pop | JonasBlakewood | https://pixabay.com/music/indie-pop-indie-pop-644527/ | Apple-ad style indie pop, vocal chants, 136 bpm |
| viral-trend.mp3 | Viral Trend | THitNCMusic | https://pixabay.com/music/upbeat-viral-trend-438252/ | Short-form upbeat |
| synth-trap.mp3 | Synth Trap | NoodlezStudios | https://pixabay.com/music/trap-synth-trap-244216/ | Synth trap, 106 bpm |

## Other assets in v3
- Footage: Docket's own UI (Frost theme, blue accent), recorded from a local production build (:3009, behind a local HTTPS proxy on :3443) with the temporary `seedtest-video@example.com` demo student (deleted afterwards). No real student data. The Ask Docket answer comes from a local stand-in (`scripts/fake-ai.mjs`), written from the demo data.
- "Canvas-style" chaos scenes: drawn from scratch in Remotion (gray boxes, red MISSING labels, notification cards). No Canvas or Instructure UI, screenshots or logos.
- Rendering: Remotion (free for individuals and companies of up to 3 people, which covers Docket; https://www.remotion.dev/license), ffmpeg-static (tool only). Inter font (OFL 1.1, `@fontsource/inter`).
- Sound effects: synthesized in code (`scripts/sfx.mjs`), original, CC0.
- No voiceover (no free, natural, clearly commercial-licensed voice was available offline; see VIDEOS-V3.md decisions).
