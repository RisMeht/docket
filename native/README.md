# Docket for Mac and iPhone

Native apps that load docketplanner.me in a real app window. Every web deploy
reaches them right away; the apps only need rebuilding when this folder changes.

Open `Docket.xcodeproj` in Xcode. Two targets:

- **Docket Mac**: its own window, Dock icon and badge (due today + missing),
  menu bar (⌘N new task, ⌘K search, ⌘1–5 pages, ⌘, settings, ⌘R reload,
  zoom, print), a Dock menu, downloads to ~/Downloads, and file pickers.
  Closing the window keeps Docket running; click the Dock icon to bring it back.
- **Docket iOS** (iPhone and iPad): edge to edge like the Home Screen web app,
  status bar that follows the theme, Home Screen quick actions, swipe back,
  share sheet for downloads, Safari view for outside links.

## Running it

- Mac: pick the **Docket Mac** scheme, then Run. It signs to run locally, no
  account needed.
- iPhone simulator: pick **Docket iOS** and a simulator, then Run.
- A real iPhone: Xcode > Settings > Accounts, add your Apple ID, then pick it
  as the Team under Signing & Capabilities. A free Apple ID's builds expire
  after 7 days. The App Store needs the $99/year Apple Developer Program.

To point either app at a local server, add `-DocketURL http://localhost:3000`
under Product > Scheme > Edit Scheme > Run > Arguments.

## How it fits with the web app

`Shared/Bridge.swift` runs before Docket's own scripts on Docket's pages. It
sets `<html data-native="mac|ios">` and `window.DocketNative`, counts the page
as installed (no "get the app" cards), and turns `navigator.setAppBadge` into
the real badge. The web side is `src/lib/native-app.ts`.

- **Canvas connect**: `QuickConnect` calls `DocketNative.connectCanvas(host)`.
  The app opens the school's Canvas in its own window; once the student is
  signed in it runs `/connect-docket.js` there (the same script as the
  bookmark), catches the `/canvas-connect#token=…` it opens, and hands the
  key to `window.__docketNativeCanvas` on the page that asked.
- **Menus**: page shortcuts call `window.__docketNavigate` (set in
  `AppRuntime`); New task, Search and Ask open through the `docket:ui` bus.
- **Links**: Docket's pages stay in the app. Links to other sites open in the
  default browser (Mac) or a Safari view (iPhone). Redirects, like signing in
  with Google or a school's Canvas, stay in the window, with a "Back to
  Docket" bar while away.

## Not done yet

- **Notifications**: web push doesn't work in an app's web view. It needs
  Apple push (APNs) on the server and a paid developer account.
- **Google sign-in** runs in the app window with a Safari user agent. Google
  showed its normal sign-in page in testing, but Google could still block
  embedded sign-in. The proper fix is the system sign-in sheet with a
  verified https callback (Associated Domains), which needs a paid team. A
  plain `docket://` callback was rejected: any app can claim that scheme and
  catch the sign-in.
- **Google Calendar connect** goes through the same Google flow, so the same
  caveat applies.
