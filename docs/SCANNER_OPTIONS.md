# Homework scanner: options and what shipped

| Option | Web? | Cost | On device | Notes |
| --- | --- | --- | --- | --- |
| Google ML Kit Document Scanner | No (Android only) | Free | Yes | The flow we copied: live outline, auto capture, review with crop/rotate/filter. |
| Apple VisionKit | No (iOS apps only) | Free | Yes | Same flow on iPhone; needs the native app. |
| ScanKit (scankit.io) | Yes, script tag / hosted page | 50 free credits, then €19 per 1,000 pages | No, pages go to its EU servers | API key visible in the browser; no live detection (file input only). |
| Scanbot / Dynamsoft | Yes | Quote / ~$1,299+ a year | Yes | Commercial licences. |
| jscanify | Yes | Free (MIT) | Yes | Needs OpenCV.js (~8 MB+), repo moved, little upkeep. |
| **scanic** (github.com/marquaye/scanic) | **Yes** | **Free (MIT)** | **Yes** | **~100 KB WASM edge detector + optional DocCornerNet neural corner model (~3.4 MB), corner editor with magnifier.** |

## Shipped (v3)

scanic does the vision; Docket adds the ML Kit-style flow on top:

- Live camera (`components/scan/live-camera.tsx`): scanic's WASM detector runs on a 480px copy of each frame (~8 a second), the page is outlined, and once it holds still for 0.9 s the photo is taken on its own (Auto, or Manual with the shutter). The camera stays open for the next page.
- Each kept photo: scanic's neural detector places the corners (falls back to the edge detector, then to the live outline, then the whole photo), scanic flattens it, and Docket's Auto / B&W / Color filters clean it up.
- Review: thumbnails, +, Crop (scanic's corner editor), Rotate, Filter, Delete, file name, one PDF under 10 MB.
- No camera (desktop, permission denied): Take a photo / Import photos or a PDF, same pipeline.

The neural model, its runtime and the ML detector are served from `public/vendor/scanic-ml/` (copied from scanic 1.8.0 and scanic-ml 0.2.0, both MIT), so nothing is fetched from a CDN and no page leaves the phone. To update: copy `node_modules/scanic/dist/scanic-mlDetector.js`, `scanic-ort.wasm.min.js` and `scanic-ml/dist/*` there again.

Why not ScanKit: every page would be uploaded to a third party, the key is public, and 50 free credits would run out in a day for a free student app.
