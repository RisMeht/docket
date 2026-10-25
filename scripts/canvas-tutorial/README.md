# Canvas connection tutorial

A 64-second narrated video using reconstructed example Canvas screens. No user recording, real school token, or student data is included. The transcript also ships as English WebVTT captions; playback is always user initiated.

Edit `storyboard.html` for the pictures and `narration.json` for the spoken instructions. Generate the shipped MP4, poster and captions on macOS from the repository root:

```sh
node scripts/canvas-tutorial/build.mjs
```

The script needs Apple's `say` command (Samantha voice), Swift/AVFoundation, Chrome and an existing Playwright installation. To use an existing tooling installation without adding it to Docket's dependencies, set `PLAYWRIGHT_MODULE` to its `index.mjs` path. `CHROME_PATH` can override the Chrome location. Temporary assets stay in the ignored `.taste-skill/tutorial/` folder.

Review the resulting video, including narration timing, dates, captions, phone playback, and first/last frames whenever changing it. The school may require an expiration date and time and may impose a short maximum lifetime. Do not promise permanent tokens. The public integration should use school-approved OAuth; see `docs/CANVAS-OAUTH.md`.
