# Canvas connection tutorial

A narrated, captioned tutorial with isolated Canvas controls from the supplied recording, plus example Docket/token screens. No browser chrome, account details, existing integrations, real token or student work is included. The date and time are separate tasks, matching Nueva’s required fields and 30-day limit. The transcript also ships as English WebVTT captions; playback is always user initiated.

The five reviewed Canvas close-ups are checked in at `public/help/canvas/`. To recreate them from the exact original 3164×2070 recording:

```sh
swift scripts/canvas-tutorial/extract-reference.swift "/absolute/path/to/recording.mov"
```

The extractor only reads frames at 15, 19 and 34 seconds, never the frame containing the real token. It stops if dimensions differ; review every exported crop before publishing. Do not put full recording frames in the repository.

Edit `storyboard.html` for the pictures and `narration.json` for the spoken instructions. Generate the shipped MP4, poster, chapters and captions on macOS from the repository root:

```sh
node scripts/canvas-tutorial/build.mjs
```

The script needs Apple's `say` command (Samantha voice), Swift/AVFoundation, Chrome and an existing Playwright installation. To use an existing tooling installation without adding it to Docket's dependencies, set `PLAYWRIGHT_MODULE` to its `index.mjs` path. `CHROME_PATH` can override the Chrome location. Temporary assets stay in the ignored `.taste-skill/tutorial/` folder.

Review the resulting video, including narration timing, dates, captions, phone playback, and first/last frames whenever changing it. Generated chapter times are checked in at `src/components/canvas/tutorial-chapters.json`; “Watch this step” uses those times, and the video selector can jump back to the beginning. The school may require an expiration date and time and may impose a short maximum lifetime. Do not promise permanent tokens. The public integration should use school-approved OAuth; see `docs/CANVAS-OAUTH.md`.
