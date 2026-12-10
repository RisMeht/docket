# Homework scanner: options (Dec 10, 2026)

| Option | Quality | License / price | Free for Docket? | Size |
|---|---|---|---|---|
| **Apple Scan Documents** (iOS/iPadOS, VisionKit, via the file picker) | Best: auto edges, auto-capture, multi-page PDF | Built into iOS | Yes | 0 KB |
| Scanbot Web SDK | Very good, live edges, auto-capture | Commercial. Quote-only annual license; 7-day dev trial; runs 1 min without a key | No | WASM, several MB |
| Dynamsoft Mobile Document Scanner / Mobile Web Capture | Very good | Commercial. From about $1,299/yr (50 browser clients), $2,999/yr (200); 30-day trial | No | Several MB |
| jscanify (MIT) / OpenCV.js (Apache-2.0) | OK on a dark desk, shaky live; what we had | Free | Yes | ~9 MB OpenCV |
| Camera photo + our crop (no library) | Good enough, reliable everywhere | Ours | Yes | ~5 KB |

**Recommendation (shipped):** iPhone/iPad open the system picker, where Choose File > Browse > ••• > Scan Documents is Apple's scanner; the PDF comes back as is. Android and computers take a photo (or pick one), drag the corners, flatten, filter, add pages. OpenCV and the live camera UI are removed (9 MB less, no flaky outline).

**For you to decide:** if Android scan quality matters later, Scanbot or Dynamsoft are the best paid picks (Dynamsoft has public prices; Scanbot needs a quote). Not integrated because neither is free for commercial use.

Notes
- Simulator check (iOS 26.5): Safari's file input shows Photo Library / Take Photo / Choose File. Scan Documents didn't appear in the simulator's picker, most likely because VisionKit needs a camera. **Check it on a real iPhone.** The hint also tells students they can scan in the Files app first and pick the PDF.
- Android has no system document scanner that a web page can open; Google Drive's scanner is app-only.
- Sources: docs.scanbot.io (license handling, pricing FAQ), dynamsoft.com/mobile-document-scanner/ask-for-quote, Apple iPhone User Guide (Scan documents in Files).
