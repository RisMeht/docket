# Homework scanner: options and what shipped

**Shipped (v5, Dec 2026): Docket's own scanner on a free, on-device engine.** It works like CamScanner and Adobe Scan: a full-screen camera with a live page outline, auto capture when the page is steady, batch scanning, auto flash, then a review screen with strong black-and-white as the default filter, crop, turn, delete and add page, and a PDF. No licence key, no reload, no yearly fee.

## Why not an SDK

Rishaan tried the Genius Scan Web SDK build (v4) and found it unusable: without a key it stops after 60 seconds until the page is reloaded, its UI only takes colours, it has no flash control, and its default filter isn't strong black-and-white. Researched Dec 11, 2026:

| | Live outline + auto capture | Flash / torch | Own UI | Default filter | Cost | Size on tap |
| --- | --- | --- | --- | --- | --- | --- |
| **Docket v5 (scanic + DocCornerNet)** | Yes | Auto / on / off where the browser allows | Docket's | Strong B&W | Free (MIT) | ~3.5 MB model + WASM, cached |
| Scanbot Web SDK | Yes | Yes | Configurable | Configurable | Quote only, about $2.5k to $20k+ a year; 7-day trial | ~8 MB |
| Dynamsoft Mobile Document Scanner | Yes | Yes | Configurable | Configurable | From $1,299 a year (50 clients) | ~1 MB + engine |
| Genius Scan Web SDK 6.10 | Yes | No | Colours only | Has "strong monochrome" | Per hostname, quote after a 30-day trial | 10.3 MB |
| ScanKit (scankit.io) | No (file input, server-side) | No | Own | n/a | 50 credits then €19 / 1,000 pages | 223 KB, uploads every page |

The paid SDKs are better tuned, but the parts students notice (outline, auto capture, flash, filter, speed) can be matched with open-source pieces, and the UI can be Docket's.

## How it works

- `components/scan/docket-scanner.tsx`: the full-screen scanner. Camera: live outline (drawn straight into an SVG each frame), a status pill ("Hold steady", "Move closer", "Too dark"), auto capture after the page has been steady for 1.1 s with a ring filling on the shutter, Auto / Manual, flash Auto / On / Off (only shown when the camera has a torch), photo import, a tray that counts pages. Review: swipe between pages, B&W / Grayscale / Color / Original for all pages, crop with a magnifier, turn, delete, add a page. Escape steps back; leaving with pages asks first.
- `lib/scan/camera.ts`: rear camera at up to 2560×1440 with continuous focus; torch through `applyConstraints({advanced: [{torch}]})` (Android Chrome, iOS 17.4+). Auto flash turns on after about a second of a dark view and off when it's clearly bright.
- `lib/scan/engine.ts`: the live outline comes from scanic's WASM detector on a ≤480 px copy of the frame every 60 ms. After a capture the DocCornerNet model (scanic-ml, ONNX Runtime Web) finds the corners on the full photo, falling back to scanic, then the live outline.
- `lib/scan/same-page.ts`: batch scanning. A tiny normalised copy of the page at capture is compared with what's under the camera; auto capture re-arms only once a different sheet has been there for three readings, so shaking hands don't take the same page twice.
- `lib/scan/enhance.ts`: filters. Each one first measures the paper's light (brightest pixels per block, smoothed), divides it out to remove shadows and uneven light, then: B&W maps to near pure black and white (faint ruled lines drop out), Grayscale keeps tones, Color white-balances on the paper and lifts saturation.
- `lib/scan/render.ts`, `scan.worker.ts`, `darkroom.ts`: flattening, filters and JPEG encoding run in a Web Worker with OffscreenCanvas (main thread if that isn't available), so the camera never stutters.
- `lib/images-to-pdf.ts`: pages become a PDF (edge to edge); if it's over 10 MB the pages are re-encoded smaller.
- `components/scan/scan-flow.tsx`: loads the scanner only when Scan is tapped (warmed on hover or when idle on a fast connection), then Docket's confirm sheet: preview, page count and size, rename, Turn in to Canvas, Save to notes, Scan again.
- iPhone/iPad also keep **Use iPhone scanner** (the system's Scan Documents through the file picker).
- Camera blocked or missing: "Add photos or a PDF"; photos go through the same review and filters.
- Tests: `src/test/scan-engine.test.ts` (filters, same-page check, outline sanity, auto flash), `src/test/scan-files.test.ts`.

## Removed

The Genius Scan Web SDK (v4): `lib/scan/sdk.ts`, the `@thegrizzlylabs/web-geniusscan-sdk` dependency, its `[data-scan-layer]` CSS and the `NEXT_PUBLIC_SCANNER_LICENSE` key (no longer read; it can be deleted from `.env.local` and doesn't need adding in Vercel). ScanKit, Scanbot and Dynamsoft were not used.
