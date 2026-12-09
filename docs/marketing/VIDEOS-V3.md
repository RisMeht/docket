# Videos v3: status and decisions (2026-12-08)

**Status: stopped partway (usage limit).** Done: phase 1 (ad research), phase 2 (music), most of phase 3 setup. Not done: footage recording, the 12 master videos, variants, loudness check, 30-day posting plan.

## Done
- `docs/marketing/AD-RESEARCH.md`: 15 ads watched with measured cuts per second, plus 12 formats to steal.
- 11 Pixabay tracks in `marketing/videos-v3/music/` (gitignored), logged in `LICENSES.md`. `scripts/analyze-music.mjs` writes each track's bpm, beat phase and loudest 24 s window to `music/analysis.json`.
- `scripts/seedtest-video.ts` now also adds past graded work, 3 announcements, 3 teacher messages, 3 calendar events, a pinned note, accepts Terms, and takes an optional `SEED_PASSWORD` and `SEED_KEEP_TODAY`.
- `marketing/videos-v3/scripts/reseed.sh`: one step re-creates the demo student with Christmas mode off and the Bloom light theme (Rishaan: the Christmas lights look bad on phones).
- `marketing/videos-v3/scripts/fake-ai.mjs`: local OpenAI-compatible stand-in so Ask Docket can answer during recording (no AI key on this Mac). The answers are written from the demo student's data.
- Simulator: Docket added to the iPhone 17 Pro home screen as a web app (no Safari bars), status bar set to 9:41.

## Decisions
- TikTok Creative Center and its music library need a TikTok Ads login, so research used the public Meta Ad Library plus organic TikTok search.
- Only tracks without Pixabay's "Content ID Registered" flag were kept, to avoid claims on Shorts and Reels.
- Remotion chosen for the edit (installed in `marketing/videos-v3/`, not the app's package.json).
- Recording uses a production build (`next start -p 3009`, launch config `docket-video-3009`) to hide the Next.js dev badge.

## Blocker found (next step)
The production server sets the session cookie with `Secure`, and Safari in the simulator drops Secure cookies on `http://localhost`, so the home screen web app can't stay logged in. Fix options: (1) record from the dev server with the Next dev indicator turned off, or (2) put an HTTPS proxy in front of port 3009 and add its root cert to the simulator (`xcrun simctl keychain booted add-root-cert`).

## Trending sounds (checked 2026-12-08, third-party trackers)
"Huss huss" lip-sync, "Gonna Make You Sweat (Everybody Dance Now)", holiday songs (All I Want for Christmas Is You, Last Christmas). @docketplanner is a business account, so only sounds in TikTok's Commercial Music Library can be used; check there when posting.
