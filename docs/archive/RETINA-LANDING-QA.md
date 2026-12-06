# Retina landing continuation, v1.19.1

## Direction and references

Continues the established illustrated Docket direction, rather than dealing a new visual identity. Revisited the live [Notion homepage](https://www.notion.com/), [Linear homepage](https://linear.app/) and [Apple Mac page](https://www.apple.com/mac/). Visually inspected Notion and Linear in the browser. Applied the useful principles: large product proof, short outcome-led sections, readable hierarchy, quiet supporting surfaces and one workflow at a time. No competitor artwork, copy, customer logos or usage claims were imported.

The existing cycling headline, student/hand/plane illustrations, automatic continuous theme carousel and clickable FAQ remain. The user's established illustration/glass preferences override generic taste-skill prohibitions on those brand elements. This is a targeted continuation, not a new direction draw.

## Real footage and sharpness

User explicitly approved a separate sample-only Chrome window. Native macOS window recording captured the actual optimized Docket app at roughly 2880×1846, with a 1440 CSS-pixel viewport and device pixel ratio 2. The old source was only 1280×800. Browser chrome is cropped out; idle spans are trimmed. No upscaling, fabricated HTML app scene, still-image slideshow, temporal blending or real assignment submission.

- Desktop: `docket-tour.mp4`, 2880×1492, H264/30fps, 27 seconds, 6,969,388 bytes at the initial final export.
- Phone: `docket-tour-compact.mp4`, 1440×746, H264/30fps, 27 seconds, about 4.1MB. Same timeline, downsampled from native source.
- Poster: native frame from the finished movie, same crop/aspect ratio.
- Actual Today crop: 1440×1260. Actual Calendar crop: 2280×1300, with all eight sample deadlines visible.

`scripts/finish-native-recording.swift` takes an edit manifest containing native source clips, source ranges and crop dimensions, then exports a web-ready MP4 and matching poster. It rejects upscaling. Optional `outputScale` creates the phone version. Native source/edit manifests remain ignored under `.taste-skill/`; the old browser-frame encoder is not the source for this release.

The film shows Today, opening an assignment, actual instructions, Files/Write/Link options, closing, Calendar and Today. Chapter captions follow the edited timeline. Lazy loading, muted inline autoplay, offscreen/background pause, data-saving poster fallback and reduced-motion behavior remain. A small stationary desktop pointer is visible in the app toolbar in the source; a cosmetic pointer-position click was rejected by automatic review because its native target was ambiguous, so it was omitted without a workaround.

## Sample-data isolation

All data is from the existing disposable local fixture `perf1@example.com`, temporarily displayed as Maya Chen. Only a local SQLite database was used. A loopback-only, GET/HEAD-only recording harness selected that fixed fixture and stripped response cookies, so the Chrome user's own session was not replaced. No application auth route or general bypass was created. The temporary harness file was removed, its server and the temporary production server were stopped, the isolated recording tab/window was closed, and the fixture was restored. No production data, Canvas submissions, credentials or purchases were touched.

## Supporting design changes

- Today now shows the actual app, matching the hero rather than a smaller recreated checklist.
- Evening-plan panel fills its companion column with a clear top-to-bottom reading order.
- Calendar has a sharper crop centered on visible deadlines, not an empty part of the day.
- Increased the Calendar heading's measure after a desktop wrap check.
- Supporting Inbox/assistant surfaces are quieter; cards stack through tablet widths to keep the conversation readable.
- Copy accurately distinguishes Inbox messages/announcements from assignment comments. Assistant example no longer invents a highest-points claim.
- Setup story uses sequential exit/enter transitions with invisible height sizers. Two screens no longer ghost over each other, and the panel keeps a stable height. Motion is omitted when paused/reduced.

## Verification

- TypeScript, changed-file ESLint and all 328 tests across 30 files passed before the final small layout/copy refinement. Final optimized webpack build and TypeScript were also checked afterward.
- Browser playback confirmed desktop decoded at 2880×1492, readyState 4, time advancing, paused false, no media error. Phone decoded the compact movie at 1440×746 with no error.
- Browser checks at 1280, 768 and 390 CSS pixels showed no document horizontal overflow. Reviewed hero and feature screenshots. Phone headings fit their layouts, and tablet supporting cards now stack. Bounding-box height alone is not a line-count measurement for stretched grid children.
- Offscreen video pause confirmed after navigating to Features.
- Setup preview sampled across different automatic phases: exactly one visible panel, stable 356.75px picture height on desktop. Screenshot inspection confirmed no doubled-screen text.
- Browser QA uses CUA, not the taste inspector's independent browser driver. Do not claim that the standalone taste inspector ran or returned zero failures.

## Visual critique

ROUND 1
Seen in one second: a student planner, with a prominent working-app view.
Idea (one sentence): Docket's real school-day workflow is the proof behind its illustrated promise of order.
Live thing: automatic actual-app film, plus continuous theme previews and contextual automatic examples.
Layout words by section: hero=illustrated headline and wide real film / daily work=real Today and dark evening plan / submission=offset explanation and automatic example / week=wide real calendar / context=asymmetric conversation and assistant, then grades / themes=continuous rail / setup=ordered explanation / FAQ=clickable answers.
Scores: design 7.8 · usability 8.0 · creativity 7.5 · content 8.0 → overall 7.8 (subjective internal review, not an external rating).
Caps applied: none; real product footage and explicit sample/example labels.
Top three problems and fixes:
1. Old footage was soft when enlarged on Retina: replaced with native source, not a re-encode of the old film.
2. Daily-work picture differed from the app and left its companion panel visually short: replaced with an actual crop and stretched the evening-plan composition.
3. Calendar preview showed too little useful work; tablet conversation cards were cramped: framed visible deadlines and stacked those cards through tablet widths.

Remaining: the full desktop interface is intentionally a small overview on a phone, not a readable substitute for opening the app. Real school-specific functionality and Safari/physical-device certification are not established by this landing-page review.
