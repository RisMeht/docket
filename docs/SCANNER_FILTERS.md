# Scanner filters: how the good apps do it, and Docket's pipeline (Dec 11 2026)

## What the leading apps do
- **Apple Notes / VisionKit** (`VNDocumentCameraViewController`): full sensor still (12 MP), auto capture once the outline is steady,
  perspective fix, then Color / Grayscale / B&W / Photo. Color flattens lighting and whitens paper; B&W is a local threshold.
- **Adobe Scan**: default is **Auto color**; others Grayscale, Whiteboard, Light text. Adobe's patent US10559067 removes shadows by
  building a shadow map (gradient image, binarise, dilate 3-5 px, median 3-5 px) and correcting each region against the paper colour.
- **CamScanner "Magic Color"**: paper to white, ink darker, colours more saturated, mild sharpen. Also has B&W, Gray and Lighten. A
  "Remove shadows" toggle on newer versions.
- **Microsoft Lens**: Document mode (flatten, whiten, sharpen), Whiteboard mode (strong background removal, glare suppression, boosts
  marker colour), Photo. Real still, not a video frame.
- **Genius Scan**: auto capture when steady, curved-page dewarp ("distortion correction") on iOS, B&W / Color / Photo filters.
- **Dropbox doc scanner** ([dropbox.tech](https://dropbox.tech/machine-learning/fast-document-rectification-and-enhancement)): per-pixel
  `J = gain(x,y)·I + offset(x,y)`, with gain and offset fitted so the background is uniformly white and text high-contrast.

## Capture
- All of them shoot a **full-resolution still**, not a video frame. On the web: `ImageCapture.takePhoto()` (Chrome on Android, highest
  photo resolution). Safari has no ImageCapture, so on iPhone the stream is opened at the highest 4:3 size it gives (ask 4032×3024) and
  frames are taken from that. A letter page filling ~80% of a 3024 px wide frame is ~280 DPI; the old 1920×1440 stream gave ~170.
- **Sharpest frame**: variance of the Laplacian (Pech-Pacheco 2000) on the page area. Auto capture fires only when the outline is
  steady **and** the frame is at least 85% as sharp as the best seen while holding (focus has settled), then takes 3 frames ~70 ms
  apart and keeps the sharpest.
- **Corners**: detectors run on a 1000 px copy, so a corner can be off by 4+ px at full size, which leaves a sliver of table. Each side is
  re-fitted on a half-resolution copy of the still, then the warped page's borders are checked and any dark strip (table) trimmed.

## Processing research
- **Background estimation + division** is the core of every good result (Bako et al. ACCV 2016, Kligler et al. CVPR 2018 "visibility
  detection", Jung et al. ACCV 2018 "water-filling", Lin et al. BEDSR-Net CVPR 2020). Paper reflectance is ~constant, so
  `I / background` cancels lighting. The classic cheap version: downscale, grey **closing** (dilate removes ink, erode puts big
  structures such as shadow edges back where they were), median to drop leftovers, small blur, upscale, divide.
- **Per channel, not luminance**: a hand shadow is lit by different light (blue sky fill, warm lamp), so dividing only brightness
  leaves a brown/blue blotch. Dividing R, G and B by their own background removes the shadow and white-balances locally in one step.
  This was the cause of Docket's brown blotches (old `enhance.ts` divided luminance and white-balanced globally).
- **Shadow edges**: a plain max+blur background bleeds the bright side into the shadow, leaving a dark rim. Closing + median keeps the
  edge in place to within the median radius.
- **B&W**: Sauvola (`T = m·(1 + k·(s/R − 1))`, Sauvola & Pietikäinen 2000) or Wolf-Jolion (2004) on the flattened image. After
  division Sauvola needs a small k (~0.1) or pencil disappears. Stats at ¼ scale are enough and save memory.
- **Glare** (glossy binder, lamp reflection) is additive, not multiplicative: ink under glare is washed out. Model `I = a·R + g`,
  estimate `g` where the background is far brighter than its wide surroundings and nearly white, subtract, then divide.
- **Denoise / sharpen**: division amplifies noise in dark shadow. Paper noise is removed by the white-point clip; colour noise by
  fading saturation near paper. A light unsharp mask (radius ~1 px, amount 0.5-0.7) on brightness only restores crispness.
- **Curl dewarp** (Genius Scan, Adobe on iOS): needs text-line or 3-D models (e.g. page-dewarp, DocUNet). Out of scope here; the
  flat-page homography covers homework on a desk.

## Docket's pipeline (picked)
1. Real still (takePhoto, else the sharpest of 3 frames from a 4032×3024 stream). 2. Corners refined at full size, page warped
   with bilinear sampling at up to 2600 px long side (~240 DPI letter), dark border strips trimmed.
3. Background: per channel at ~640 px, closing (radius ~1% of the side), median 5×5, box blur, bilinear upscale.
4. Glare: additive estimate removed where the background is near-white and above its wide median.
5. Divide each channel by its background (a "Remove shadows" slider blends local vs. one global paper colour).
6. Filters: **Auto** = flattened colour, white point at the paper, contrast curve, colour boost away from paper, unsharp mask.
   **B&W** = Sauvola (k 0.12) on flattened brightness with a soft ramp so strokes stay smooth. **Grayscale** = flattened brightness
   with a contrast curve. **Original** = perspective only.
7. JPEG q 0.82 at 2600 px (~250 DPI); PDF re-encodes smaller only if 5+ pages pass 10 MB.

Why: it's the method every paper and app converges on, it is deterministic and explainable, it runs in plain TypeScript in the
existing worker (no 8 MB OpenCV.js download), and it is testable in Node. Timings and old-vs-new outputs: `docs/scanner-compare/`.

**3.17.1:** the live stream is back to 1920x1440. At 4032x3024 an iPhone stalled on the per-frame canvas copy (no outline) and iOS killed the page at capture (grey screen, ~150 MB of frames). Full-size stills only through `takePhoto` (Chrome on Android); iPhone keeps the sharpest of 3 frames at 1920x1440.
