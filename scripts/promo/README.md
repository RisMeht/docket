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
