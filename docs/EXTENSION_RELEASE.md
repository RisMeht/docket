# Releasing Docket for Canvas 1.1.2 (one-click Connect Canvas)

**1.1.2 is the version to upload** (1.1.0 and 1.1.1 were never published).
Same permissions as 1.1.0 below, nothing new to justify. On top of 1.1.0:

- **Log in to Canvas.** If the student isn't logged in to Canvas, the tab
  opens on the extension's own "Log in to Canvas" page (`login.html`: three
  steps, a big button to the school's Canvas log-in). That works for schools
  whose sign-in lives on Google, Microsoft or a school portal, where the
  extension can't run. On Canvas's own log-in form, a Docket panel sits
  beside the form with an arrow to it. After log-in, the Allow card asks.
- **Fast first sync.** The key is posted with `background: true`: Docket saves
  it and answers at once, then syncs. Where keys are blocked, the classes are
  pushed first on their own, then everything else.
- **Survives updates.** The bridge left in an open Docket tab after an update
  steps aside instead of throwing "Extension context invalidated", and the
  new copy takes over.

Zip: `docket-for-canvas-1.1.2.zip` (command in step 3, with 1.1.2).


The code is in `extension/`. Nothing has been published. Docket's web side
already works with both the old (1.0.5) and the new extension: with 1.0.5 a
student is told the extension needs an update and is offered the access key
instead, so you can publish whenever you're ready.

## What changed in 1.1.0

- **Connect Canvas.** Docket asks the extension to open the student's Canvas in
  a new tab. A small Docket card there asks to connect. On **Allow**, the
  extension makes a Canvas access key named "Docket" for that student
  (`POST /api/v1/users/self/tokens` with the page's CSRF token, 120 days, then
  29, then 6 if the school caps it), posts it straight to Docket's
  `/api/canvas/connect` with the student's Docket sign-in, and closes the tab.
  The key never passes through a web page's scripts.
- **Schools that block student keys:** the extension falls back to its
  session-based sync (`/api/extension/sync`), same as before.
- **No reload after install:** on install it adds its bridge to Docket tabs that
  are already open, so onboarding notices it and carries on.
- **Test site:** also runs on `https://test.docketplanner.me`, and syncs go to
  whichever Docket the student last used.

## Steps

1. Check the version in `extension/manifest.json` is **1.1.2**. For any later fix, bump it again: the Web Store refuses an
   upload with a version it has seen.
2. Optional, try it unpacked first: Chrome > `chrome://extensions` > turn on
   Developer mode > **Load unpacked** > pick the `extension/` folder. Remove the
   Web Store copy first so they don't both run. Then on test.docketplanner.me,
   make a new account and go through onboarding (see the test steps in
   HANDOFF.md).
3. Make the zip (from the repo root):

   ```bash
   cd extension && rm -f ../docket-for-canvas-1.1.2.zip && zip -r ../docket-for-canvas-1.1.2.zip . -x ".*" && cd ..
   ```

   The zip must have `manifest.json` at its top level (it does with the
   command above). Don't commit the zip.
4. Open the [Chrome Web Store Developer Dashboard](https://chrome.google.com/webstore/devconsole),
   pick **Docket for Canvas**, then **Package > Upload new package**, and choose
   `docket-for-canvas-1.1.2.zip`.
5. **Store listing:** update the short description to match the manifest:
   "Connect Canvas to Docket, the free student planner, in one click:
   assignments, missing work, what's done and grades." Optionally add a
   screenshot of the Docket card on Canvas.
6. **Privacy practices** tab, permission justifications (paste these):
   - `storage`: Remembers which Canvas school and which Docket site the student
     uses, when it last synced, and a connect request while it's in progress.
   - `alarms`: Runs the hourly background sync that keeps Docket up to date
     for schools that don't allow access keys.
   - `scripting` (new): Right after install, adds the extension's small
     messaging script to Docket tabs that are already open, so setup can
     continue without the student reloading the page. Only used on
     docketplanner.me and test.docketplanner.me.
   - Host permission `*://*.instructure.com/*`: Shows the Docket consent card
     on the student's own Canvas, makes the "Docket" access key there when the
     student chooses Allow, and reads their courses and assignments for the
     sync. Canvas schools are hosted on instructure.com.
   - Host permissions `https://docketplanner.me/*` and
     `https://test.docketplanner.me/*` (test is new): Sends the access key or
     synced Canvas data to the student's own Docket account, and lets the
     Docket website ask the extension to connect or sync.
   - **Single purpose:** "Connects a student's Canvas account to Docket, their
     student planner, and keeps it in sync."
   - **Data use:** it handles authentication information (the Canvas access
     key) and personal information (course work, grades). Tick those. It's only
     sent to Docket, for the planner the student asked for; not sold, not used
     for ads, not used for creditworthiness. Remote code: **No**.
7. **Submit for review.** A new permission (`scripting`) and a new host can make
   the review take a few days. Chrome then updates installed copies by itself,
   usually within a few hours of approval.
8. After it's live: open `chrome://extensions`, check Docket for Canvas shows
   1.1.0 (or click **Update**), then run the full flow once on
   docketplanner.me.

## If review asks about the key

The extension does what Canvas's own Account > Settings > "+ New Access Token"
button does, with the same endpoint and CSRF token, and only after the student
chooses Allow on the card. The key is named "Docket", has an expiry, is
encrypted on Docket's server, and the student can delete it any time in
Canvas settings or disconnect in Docket.
