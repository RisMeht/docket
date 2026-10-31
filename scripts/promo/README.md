# The Docket film

The 50-second promo behind "Watch the film" on the landing page
(`src/components/landing/film-player.tsx`). It's styled like Apple's product
films: big SF Pro type on black, the real app inside a Mac and an iPhone,
cuts on the beat, and the logo on the final hit. The music is punchy
electronic: a chord stab on every cut and an impact under the logo.

1. Music (original, synthesized, nothing to license):
   `python3 scripts/promo/music.py /tmp/music.wav`
2. Frames (Chrome steps through `film.html` at 30 fps; needs `playwright-core`):
   `PLAYWRIGHT_CORE=…/playwright-core/index.mjs node scripts/promo/render.mjs /tmp/frames`
   Add `--at 1,10,33` to check a few moments first.
3. Encode (H.264 + AAC):
   `swiftc -O -o /tmp/encode scripts/promo/encode.swift`
   `/tmp/encode /tmp/frames /tmp/music.wav public/landing/docket-promo-v2.mp4 1920 5000000 public/landing/docket-promo-poster.jpg 33.5`
   `/tmp/encode /tmp/frames /tmp/music.wav public/landing/docket-promo-v2-compact.mp4 1280 2400000`

Timing lives in two places that must agree: the two-second bars in
`music.py` (120 BPM) and the `from`/`to` times in `film.html`. The footage
and stills come from `public/landing`. Give a re-cut film a new file name (now `-v2`, after the music changed)
instead of overwriting it in place (browsers cache it).

## Using a real song instead

Pick a track that's cleared for YouTube (the YouTube Audio Library is safest;
other "free" libraries can still get Content ID claims). Then:

1. `afconvert -f WAVE -d LEI16@44100 -c 2 song.mp3 /tmp/song.wav`
2. `python3 scripts/promo/beats.py /tmp/song.wav /tmp/music.wav [--start 12]`
   prints the tempo and `bar` (seconds per bar) and writes the 25 bars the film
   plays to, starting on a downbeat and fading out at the end.
3. Render with `--bar <bar>` so every cut lands on a downbeat, then encode as
   above with `/tmp/music.wav`.

## YouTube

Render 4K (`--scale 2`) and encode at YouTube's suggested rates:
`AUDIO_BITRATE=384000 /tmp/encode /tmp/frames4k /tmp/music.wav docket-film-youtube.mp4 3840 40000000 thumb.jpg 33.5`,
then `sips -Z 1280 thumb.jpg` for the thumbnail. Title and description are in
`youtube.md`. Keep the 4K file out of `public/` (it's ~250 MB).
