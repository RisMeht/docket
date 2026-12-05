# Docket for iPhone and Android

A native app for Docket, built with Expo (React Native) and Expo Router. It
uses the system's own components, so on iOS 26 the tab bar, sheets, buttons
and navigation bars are real Liquid Glass, sheets swipe down at 120fps, and
icons are SF Symbols (Material Symbols on Android). It talks to the same API
as docketplanner.me, so data and the Canvas connection are shared.

This replaces nothing yet: `native/` (the WKWebView wrapper) still works.

## What v1 does

- Sign in with Google (Apple's secure sign-in sheet, see below) or email and password.
- **Today**: due today, missing, tasks and tomorrow, with three count tiles.
- **Upcoming**: everything ahead, grouped by day.
- **Classes**: each class with its grade, then a class page.
- **You**: profile, links to the web for themes, rewards and settings, sign out.
- **Assignment sheet** (two heights, swipe down to close): instructions,
  links, Mark done, Open in Canvas.
- **Turn in sheet**: Files, Photos (sent as JPEG, never HEIC) or Camera,
  plus text and link submissions. Files go straight to the school's Canvas
  storage with a progress bar, using the same three steps as the website
  (`/api/assignments/[id]/upload` then `/submit`).
- **New task sheet**: title, when, priority, class.
- Opens instantly from the last data it saw, refreshes on launch, on pull
  down, and when it comes back after 5 minutes. It never polls (Neon budget).

## Run it on your iPhone (free Apple account)

You need a Mac with Xcode and CocoaPods. If `pod` isn't installed, install
it for your user and put it on your PATH (add both lines to `~/.zshrc`):

```bash
gem install --user-install cocoapods
export PATH="$HOME/.gem/ruby/2.6.0/bin:$PATH"   # match your Ruby version
export LANG=en_US.UTF-8                          # CocoaPods needs UTF-8
```

```bash
cd mobile
npm install
npx expo run:ios --device     # pick your iPhone; first build takes a few minutes
```

In Xcode, set your Apple ID as the Team when asked (Signing & Capabilities).
Free-account builds stop opening after 7 days; run the command again to
refresh. The Simulator works too: `npx expo run:ios`.

Android: `npx expo run:android` with Android Studio installed.

Builds talk to the test site (test.docketplanner.me, same data as
production) until the app's server routes ship to production; then change
the default in `src/lib/api.ts`. To use a local server instead, start it with
`EXPO_PUBLIC_DOCKET_URL=http://<your-mac>.local:3000 npx expo run:ios`.

## Google sign-in

Google blocks sign-in inside embedded web views, so the app opens
`/api/auth/google?app_challenge=…` in Apple's sign-in sheet
(`ASWebAuthenticationSession` via `expo-web-browser`). The callback sees the
challenge in the OAuth state and, instead of setting a cookie in the sheet,
redirects to `docket://auth?code=…`: a two-minute signed code bound to the
challenge (S256, as in PKCE). The app posts the code and its secret verifier
to `/api/auth/app-exchange`, which sets the normal session cookie. The sheet
returns the redirect only to the app that opened it, and a stolen code is
useless without the verifier. Server side: `src/lib/app-handoff.ts`.

## Checks

```bash
npm run typecheck
npm run lint
```

## Next

- **Push notifications** (APNs) need the paid Apple Developer Program.
- **TestFlight and the App Store** need the paid program too
  (`npx eas-cli build -p ios` then `eas submit`).
- Combine several photos into one PDF before turning in, a document
  scanner, widgets, and a Live Activity for the next thing due.
