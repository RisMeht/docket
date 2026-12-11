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
- `lib/scan/camera.ts`: the rear camera's whole 4:3 picture (1920×1440, zoom 1x) with continuous focus, shown letterboxed between a top and bottom bar like CamScanner, never cropped. (v5's first build asked for 16:9 and cropped it to fill the screen, so phones showed about 60% of the view: "so zoomed in", and pages rarely fit.) torch through `applyConstraints({advanced: [{torch}]})` (Android Chrome, iOS 17.4+). Auto flash turns on after about a second of a dark view and off when it's clearly bright.
- Finding the page (`lib/scan/eye.ts` in a Web Worker, `eye.worker.ts`; `engine.ts` is the client, with a main-thread fallback and time limits): each ≤480 px frame goes to both scanic's classic detector and the DocCornerNet model; `lib/scan/fit.ts` checks each guess against the picture (a page edge has a steady brightness step along every side), prefers the page over its own ruled area, and snaps each side onto the strongest nearby edge. The model loads in the background; the live view never waits for it. Captured photos get the same on a 1000 px copy (model gets up to 3 s, then the live outline is used).
- Measured on 35 generated phone photos (`scripts/perf/scan-bench-images.mts`, `scan-bench.mjs`, `scan-bench-fit.mts`: light, white, gray and wooden desks, carpet, clutter, shadows, dim warm light; corners within 3% of the diagonal): classic alone 23/35, model alone 27/35, both plus `fit` 31/35 (the misses: white paper on a white desk). About 35-60 ms per frame at 4x slower CPU.
- `lib/scan/same-page.ts`: batch scanning. Auto capture re-arms when the outline has been gone for 0.3 s (a hand swapping or flipping the sheet), or for three readings in a row the outline sits 5% of the diagonal elsewhere or the writing differs (a tiny normalised copy of the page), so shaking hands (1-2%) don't take the same page twice.
- `lib/scan/enhance.ts`: filters. Each one first measures the paper's light (brightest pixels per block, smoothed), divides it out to remove shadows and uneven light, then: B&W maps to near pure black and white (faint ruled lines drop out), Grayscale keeps tones, Color white-balances on the paper and lifts saturation.
- `lib/scan/render.ts`, `scan.worker.ts`, `darkroom.ts`: flattening, filters and JPEG encoding run in a Web Worker with OffscreenCanvas (main thread if that isn't available), so the camera never stutters.
- `lib/images-to-pdf.ts`: pages become a PDF (edge to edge); if it's over 10 MB the pages are re-encoded smaller.
- `components/scan/scan-flow.tsx`: loads the scanner only when Scan is tapped (warmed on hover or when idle on a fast connection), then Docket's confirm sheet: preview, page count and size, rename, Turn in to Canvas, Save to notes, Scan again.
- Review: a drag pager (works inside windows that lock scrolling, which broke the old scroll strip on phones), a thumbnail row to jump to any page, arrows and arrow keys on a computer. Camera controls are clear glass over the viewfinder; review and crop use the theme (glass, accent Save, segmented filter switch, chrome tool bar). "Use iPhone scanner" was removed (Rishaan, Dec 11).
- Camera blocked or missing: "Add photos or a PDF"; photos go through the same review and filters.
- Tests: `src/test/scan-engine.test.ts` (filters, same-page check, outline sanity, auto flash), `src/test/scan-files.test.ts`.

## Removed

The Genius Scan Web SDK (v4): `lib/scan/sdk.ts`, the `@thegrizzlylabs/web-geniusscan-sdk` dependency, its `[data-scan-layer]` CSS and the `NEXT_PUBLIC_SCANNER_LICENSE` key (no longer read; it can be deleted from `.env.local` and doesn't need adding in Vercel). ScanKit, Scanbot and Dynamsoft were not used.
