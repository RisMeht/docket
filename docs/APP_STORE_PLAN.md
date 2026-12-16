# Docket on the App Store: plan (Dec 11 2026)

Not submitted. This is what it takes and the order to do it in.

## Approach: Capacitor shell around the live site
- **Capacitor 7** (`@capacitor/ios`) wraps a WKWebView that loads `https://docketplanner.me`
  (`server.url`), so every web deploy updates the app the same minute, no review per change.
- Keep it in its own folder (`apps/ios-shell/`, own `package.json`) so `next build` and Vercel never
  see it. Not scaffolded yet: it needs Xcode signing with Rishaan's Apple ID, and nothing in the
  web build depends on it.
- Bundle a small offline page in the app (the shell shows it when the site can't load) so the
  first launch with no signal isn't a blank WebView.

## Guideline 4.2 (minimum functionality): what makes it more than a website
Apple rejects "repackaged websites". Docket needs native pieces that a tab can't do:
1. **Native push** (APNs via `@capacitor/push-notifications`) for due-soon reminders and teacher
   comments, sent by the existing push code with an APNs path next to Web Push.
2. **Home-screen widget** (WidgetKit, Swift): "Due today" count and the next 3 items, read from
   `/api/assignments` with the session token stored in the Keychain.
3. **Scanner with VisionKit** (`VNDocumentCameraViewController` through a tiny plugin): Apple's own
   edge detection and capture, then Docket's filters. Clear native value.
4. **Share extension**: share a link, PDF or photo from any app into a new task or scan.
5. **Siri / App Intents**: "Add a task in Docket", "What's due today".
6. Haptics (`@capacitor/haptics`) and the native status bar / safe areas.
Items 1–3 are the minimum to submit with; 4–6 make 4.2 a non-issue.

## iOS Share Extension (Share to Docket on iPhone)
iPhone Safari and Home Screen web apps have no Web Share Target, so "Share → Docket" only exists
through the app. The web side is ready (3.23.0): Android, Chrome and Edge already share files into
the "Share to Docket" sheet; the extension feeds the same sheet.
- **Target**: an Xcode Share Extension (`ShareViewController`, Swift) in the Capacitor project.
  `NSExtensionActivationRule`: up to 20 files of PDF, images, Word/Pages/Keynote/PowerPoint,
  plain text and URLs (`NSExtensionActivationSupportsFileWithMaxCount`, `...ImageWithMaxCount`,
  `...WebURLWithMaxCount`, `...TextWithMaxCount`).
- **Hand-off**: the extension can't run the web app, so it copies the items into the App Group
  container (`group.me.docketplanner.app/Inbox/<id>/`) with a small `share.json`
  (`{ id, at, title, text, url, files: [{ name, type, size }] }`, the same shape as
  `lib/share-inbox.ts`), then opens `docket://share?id=<id>` (`extensionContext.open` through the
  responder chain) and completes.
- **App side**: a Capacitor plugin (`ShareInbox`) lists and reads that folder; on
  `appUrlOpen` with `docket://share` the shell loads `/today?shared=<id>&native=1` and the page
  asks the plugin for the files instead of IndexedDB (one `if` in `ShareSheet`: native source
  first, IndexedDB second). Everything after that (turn in with confirm/progress/retry, attach
  to a task, save to Scans with backup, new task) is the existing web code.
- **Links/text only**: skip the folder; open `docket://share?title=…&url=…`, which the shell
  turns into `/today?share_title=…&share_url=…` (New task, filled in), as Android does now.
- **Clean-up**: the app deletes `Inbox/<id>` once the sheet is done; anything older than a day
  is removed at launch (matches the 24 h rule in `lib/share-inbox.ts`).
- **Review note**: this is item 4 of the 4.2 list; record "share a PDF from Files → Turn in" for
  the review video.

## Other review points
- **Sign in with Apple** is required because Docket offers Google sign-in (guideline 4.8).
- **Account deletion** inside the app (5.1.1(v)): Settings already has it; make sure it's reachable.
- **Privacy**: App Privacy labels (email, name, school data from Canvas, usage), a privacy policy
  URL (exists at /privacy), and the age rating (13+, matches the terms).
- **Rewards / gems**: if gems or shop items are ever sold for money, that's In-App Purchase
  (3.1.1). Today they're earned only, which is fine.
- **Canvas login** happens on the school's site: open it in `ASWebAuthenticationSession`, not the
  WebView, or Google/SSO pages refuse to load.

## Assets
- App icon 1024×1024 (no alpha) from `src/lib/pwa-icon.tsx`; Xcode makes the rest.
- Screenshots: 6.9" (1320×2868) and 6.5" (1284×2778), 3–10 each; iPad 13" if iPad is supported.
  `scripts/perf/phone-shots.mjs` can take them from a seeded demo account.
- Name "Docket: Planner for Canvas", subtitle (30 chars), keywords, support URL, marketing URL.
- Launch screen: the same picture as `/splash/<size>` (storyboard with the mark on #f8fafc).

## Costs and accounts
- Apple Developer Program: **$99 / year** (individual; an organization needs a D-U-N-S number).
  Under 18: the membership has to be in a parent's or guardian's name.
- A Mac with Xcode 26 (have it), a real iPhone for testing, TestFlight for beta testers.

## Steps
1. Enroll in the Developer Program; create the App ID `me.docketplanner.app` with Push, App Groups
   (widget), Sign in with Apple.
2. `npm create @capacitor/app` in `apps/ios-shell`, `server.url` = production, add the offline page.
3. Add Sign in with Apple to the web auth (server route + button), then the native plugins above.
4. Widget + share extension targets in Xcode, sharing the session through the App Group Keychain.
5. TestFlight build for a few students for a week; fix what they hit.
6. Store listing, privacy labels, screenshots; submit. Expect 1–3 days review; a 4.2 rejection is
   answered by listing the native features with a short screen recording.

## Already in the web app that carries over
Launch hand-off, safe areas, edge swipe back, sheets, haptics (Android), offline reading, app-icon
shortcuts, share target with files and the Share to Docket sheet (Android, Chrome, Edge), scan backup across devices, voice capture, the scanner and its filters.
