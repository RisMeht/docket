# Homework scanner: options and what shipped

**Shipped (v4, Dec 2026): the Genius Scan Web SDK** (`@thegrizzlylabs/web-geniusscan-sdk` 6.10.0, The Grizzly Labs). Docket no longer has a scanner of its own: the camera, the live page outline, auto capture, crop, filters, adding pages and the PDF are all the SDK's own screens, themed with Docket's dark palette (`#191919` / `#e9e9e7`, Docket blue `#5b9eff` outline) and Inter.

## Is "ScanKit" a document scanner for a mobile web page?

Checked Dec 10, 2026. **ScanKit (scankit.io)** does scan documents and has a browser SDK, but:

- the work happens on its servers (EU): every page is uploaded to `api.scankit.io`;
- its "camera" is a plain `<input type="file" capture="environment">`: the 223 KB SDK has no `getUserMedia`, so **no live edge outline and no auto capture**;
- it needs an API key from a signup, and the free plan is 50 credits in total (not per month), then €19 per 1,000 pages.

The other ScanKit is Huawei HMS Scan Kit, which reads barcodes/QR codes in native apps only. So neither meets "edges, auto capture, crop, multi-page, PDF in a phone browser". Not used.

## Compared (live, at 390×844, same fake camera)

A homework photo on a desk was fed to each one as the camera (`scripts/perf/fake-camera.mjs`, Chrome `--use-file-for-fake-video-capture`, driven by `scripts/perf/camshot.mjs`). Screens in `perf-artifacts/scan/` (gitignored).

| | Genius Scan Web SDK | Scanbot Web SDK | Dynamsoft Mobile Document Scanner |
| --- | --- | --- | --- |
| Found and flattened the page | Yes, live outline, auto capture in ~2 s | Yes, auto capture, quality check screen | Yes (auto crop screen) |
| Prebuilt UI | Camera, review (crop, rotate, 9 filters), Add page, Done, PDF | Camera, acknowledge, review, crop, filters, PDF | Camera, crop, result; multi-page via Mobile Web Capture + Document Viewer |
| Runs on the phone | Yes | Yes | Yes |
| Without a key | Works 60 s per page load, then `MissingLicenseKeyError` until reload | Works 60 s per session | Needs a key (trial key from a signup) |
| Licence | Per hostname; free 30-day trial key from the portal, then quote | Quote only (now owned by Apryse) | Trial from the portal, then paid yearly |
| Size (loaded on tap) | 10.3 MB JS (~2.5 MB gzipped), one file | 1.3 MB JS + 6.6 MB WASM (document flavour) | ~1.1 MB + engine |
| iOS Safari / Android Chrome | iOS 16.4+, Chrome with WASM SIMD | iOS 15+, Chrome 57+ | Yes |
| Theming | Colours, language; plain DOM so Docket's font applies | Palette, texts | CSS |

**Why Genius Scan:** the full flow students know from the Genius Scan app (millions of users), the simplest integration (one call returns the pages and a PDF), on-device, plain DOM (Docket's font and colours apply), and a trial that needs no card. Scanbot is as good but heavier and quote-only; Dynamsoft needs a key just to try.

## How Docket uses it

- `src/lib/scan/sdk.ts`: `loadScanner()` imports the SDK only when Scan is tapped (or hovered, to warm it) and sets the licence for the current host; `scan()` runs `scanWithConfiguration` (camera, multi-page, Letter PDF, JPEG 72, auto filter) and re-encodes the pages smaller if the PDF is over 10 MB.
- `src/components/scan/scan-flow.tsx`: a full-screen layer appears on the tap's frame ("Opening the camera…") until the SDK's screen is up; then Docket's confirm sheet: first page preview, page count and size, rename (`<assignment> - scan.pdf`), **Turn in to Canvas** (asks "Turn in to Canvas now?", then the submit panel's own upload and turn-in), **Save to notes** (Canvas files "Docket scans" + a note), Scan again.
- iPhone/iPad: **Use iPhone scanner** opens the system file picker (Choose File > ••• > Scan Documents); the PDF it returns goes straight to the confirm sheet; photos go through the SDK's crop.
- Camera blocked (permission denied, no camera): "Add photos or a PDF", each photo goes through the SDK's crop and clean-up. If the SDK can't run at all (old browser, demo minute used up), photos become one PDF with Docket's `images-to-pdf`.
- Entry points: Scan homework in the assignment's turn-in card and the scan button next to Turn in, the + menu ("Scan homework for…"), the scan icon on Today rows (file-upload work due within 3 days). Desktop uses the webcam through the same SDK.
- `components/ui/dialog.tsx` keeps windows open while the scanner is up (`<html data-scanning>`): the SDK removes its layer on the closing tap, so that tap's "outside click" would otherwise close the assignment.

## Licence keys

Genius Scan keys are tied to one hostname. `NEXT_PUBLIC_SCANNER_LICENSE` holds `host=key,host=key` (or one bare key). Trial keys for `docketplanner.me`, `test.docketplanner.me` and `localhost` were created on Dec 11, 2026 in the Genius Scan portal (app "Docket", account docketplanner@gmail.com) and **expire Jan 10, 2027**. Before then: Request a quote in the portal (app 6682), buy, and replace the three keys. Without a valid key for the host the scanner still works for 60 seconds per page load.

## Removed

Docket's own scanner v3 (scanic WASM + DocCornerNet model in `public/vendor/scanic-ml`, `live-camera.tsx`, `scanner-dialog.tsx`, `lib/scan/geometry.ts`, `lib/scan/scanic.ts`) and the `scanic` dependency. OpenCV.js / jscanify were already gone.
