# The Docket film

The 59-second promo behind "Watch the film" on the landing page
(`src/components/landing/film-player.tsx`), made like Apple's 2026 showcase
films for MacBook Pro and MacBook Air: black, SF Pro lines that glow and
build word by word on the beat (key words in blue, a footnote under claims),
the Mac opening and the iPhone turning on a long lens, the real app in
motion full screen with the camera leaning into each action (checking work
off, turning it in, the calendar, grades, a teacher's message), the real app
in a new scene on every beat, "Just ask" with the rainbow glow for the quiet
middle, both devices on the second drop, then the name and the logo as the
song rings out.

Music: "Creative Technology Showreel" by Pumpupthemind (Pixabay Content
License, free for videos and websites, and not in Content ID). Apple's own
showcase tracks aren't licensable, so this was picked by measuring them:
both are about 150 BPM half-time future bass, bass-heavy and dark on top,
full within seconds, one dip in the middle, hard stop. This track measures
the same. `cut.py` edits it to 59 s on whole bars (150 BPM, 1.6 s bars; drops
at 3.2 s and 41.6 s), and `film.html` is timed to that edit.
`music.py` is an older, synthesized soundtrack kept as a fallback.

1. The app, from a local server (`npm run dev`, or a production build on
   :3100) with the synthetic QA account in `.env.local`. First reset its week:
   `npx tsx scripts/landing-shots/film-seed.ts`. Then, with
   `PLAYWRIGHT_CORE=…/playwright-core/index.mjs`:
   - `node scripts/promo/record.mjs` records the clips (Chrome's own frames
     at 3x, with the page's clock slowed so they come out smooth; about two
     minutes a clip). It checks a to-do off, so run the seed again after.
   - `FILM_BASE=http://localhost:3100 node scripts/promo/capture.mjs` takes
     the stills, including Today in twelve scenes for the beat cuts.
   Both write `scripts/promo/shots/` (ignored by git; the film falls back to
   `public/landing` stills without them). The ask clip stops at the question:
   a local build has no AI key, so the film draws the answer over the real
   assistant panel.
2. The song (from pixabay.com/music/beats-creative-technology-showreel-241274/):
   `afconvert -f WAVE -d LEI16@44100 -c 2 creative-technology-showreel-241274.mp3 song.wav`
   then `python3 scripts/promo/cut.py song.wav film.wav`.
   For another song, `beats.py` finds the tempo and downbeat.
3. Frames: `node scripts/promo/render.mjs /tmp/frames 30 --scale 2 --sub 4`
   (4K, four sub-frames per frame for motion blur; `--part 1/4` … `4/4` in
   four terminals renders it four times faster; add `--at 9.6,21` to check a
   few moments first, without `--sub`).
4. Encode (blends the sub-frames, adds the music):
   `swiftc -O -o /tmp/encode scripts/promo/encode.swift`
   - site: `/tmp/encode /tmp/frames film.wav public/landing/docket-promo-v4.mp4 1920 6000000 public/landing/docket-promo-v4-poster.jpg 42.6`
   - phones: `/tmp/encode /tmp/frames film.wav public/landing/docket-promo-v4-compact.mp4 1280 2800000`
   - YouTube: `AUDIO_BITRATE=320000 /tmp/encode /tmp/frames film.wav docket-film-youtube.mp4 3840 40000000 thumb.jpg 42.6`
     (keep it out of `public/`), then `sips -Z 1280 thumb.jpg`.

Give a re-cut film new file names (browsers cache them), and see
`youtube.md` for the upload text.
