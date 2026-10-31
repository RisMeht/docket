# The Docket film

The 56-second promo behind "Watch the film" on the landing page
(`src/components/landing/film-player.tsx`), made the way Apple's product ads
are: the iPhone and Mac rising on Docket blue, a smash zoom into the app,
exploded UI (the next step, a check-off, turning work in, grades), "Just ask"
with the glow, a scene on every beat, a quiet breakdown, and the logo on the
second drop.

Music: "Vibe On" by Top-Flow (Pixabay Content License, free for videos and
websites; it's registered with Content ID, so YouTube may show a claim).
It's 120 BPM and the film's timeline is laid out on its two-second bars.
`music.py` is an older, synthesized soundtrack kept as a fallback.

1. Fresh app stills (local server + the QA account in `.env.local`):
   `PLAYWRIGHT_CORE=…/playwright-core/index.mjs node scripts/promo/capture.mjs`
   writes `scripts/promo/shots/` (ignored by git; the film falls back to
   `public/landing` stills without them).
2. The song: `afconvert -f WAVE -d LEI16@44100 -c 2 song.mp3 song.wav`, then
   start it 0.105 s late so its downbeats land on even seconds, cut to 56 s
   and fade the last 3 s. For another song, `beats.py` finds the tempo and
   downbeat, and `render.mjs --bar` stretches the film to it.
3. Frames: `node scripts/promo/render.mjs /tmp/frames 30 --scale 2 --sub 4`
   (4K, four sub-frames per frame for motion blur; add `--at 9.6,21` to check
   a few moments first, without `--sub`).
4. Encode (blends the sub-frames, adds the music):
   `swiftc -O -o /tmp/encode scripts/promo/encode.swift`
   - site: `/tmp/encode /tmp/frames song.wav public/landing/docket-promo-v3.mp4 1920 6000000 public/landing/docket-promo-v3-poster.jpg 11.4`
   - phones: `/tmp/encode /tmp/frames song.wav public/landing/docket-promo-v3-compact.mp4 1280 2800000`
   - YouTube: `AUDIO_BITRATE=384000 /tmp/encode /tmp/frames song.wav docket-film-youtube.mp4 3840 40000000 thumb.jpg 9.8`
     (keep it out of `public/`), then `sips -Z 1280 thumb.jpg`.

Give a re-cut film new file names (browsers cache them), and see
`youtube.md` for the upload text.
