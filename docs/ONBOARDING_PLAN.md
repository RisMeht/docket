# Onboarding v2 plan (Dec 8, 2026)

## How Canvas connects today (all kept working)
1. **Bookmark ("quick")**: `QuickConnect` + `lib/canvas/bookmarklet.ts`. Drag a bookmark to the bar, open Canvas, click it; it mints a token with the session CSRF and posts it back. Desktop only, needs a visible bookmarks bar, blocked at some schools.
2. **Token by hand ("guide")**: `CanvasTokenGuide`, deep link to `/profile/settings#access_tokens`, six steps, paste. Phones get this by default. Tokens expire (Nueva: 30 days max).
3. **OAuth**: `/api/auth/canvas/oauth`, only for a school whose developer key is configured (`/api/canvas/oauth-config`). Still waiting on a key, so nobody sees it today.
4. **Browser extension**: `/extension` pushes to `/api/extension/sync` (`connectionSource: "extension"`, no token).
5. **Native apps**: the Mac/iPhone app's own Canvas window (`AppConnect`) hands over a token.

All of these end in `CanvasConnection` + `syncCanvasForUser`.

## Where students get stuck
- The bookmarks bar is hidden on most school Chromebooks and on Safari; dragging is a new skill for many.
- Token steps are six screens of a settings page they've never seen; expiry dates confuse; tokens expire and silently break sync.
- Phones can't do the bookmark at all.
- School search needs typing even when the email already says the school.
- Errors say what failed, not what to do.

## New flow (easiest first)
**Connect = paste one link: the Canvas Calendar Feed.** Every Canvas has it (Calendar > "Calendar Feed", bottom right). It is a read-only `.ics` URL (`/feeds/calendars/user_<code>.ics`) with every assignment and due date for every class. No extension, no token, no expiry, works on phones and Chromebooks.
- Stored as `connectionSource: "ical"` with the feed URL encrypted in `encryptedRefreshToken` (no schema change; it lives and dies with the connection). `encryptedToken` stays null, so every write-back path already no-ops like the extension.
- Server reads it (SSRF-guarded fetch from `lib/ics-calendar`), maps each assignment event to its real Canvas course and assignment id (from the event URL / UID), and reuses `upsertCoursesAndAssignments`. Course events go to `CanvasEvent`. Same ids as the API, so upgrading later merges cleanly.
- Feed gives due dates and links, not submissions or grades. Imported items have no submission type, so past-due work behaves like "nothing to submit" (check it off yourself). Only work due from today on is imported the first time, so nobody starts with a wall of false Missing.
- **Upgrade later** (Settings and a small Today nudge): bookmark, token, OAuth or extension for grades, submissions, inbox, turn-in. Any of them replaces the feed connection.

**Find the school automatically**: email domain → `<label>.instructure.com` probe + Canvas account search (existing `/api/canvas/schools`), pre-filled, one tap to confirm. A school picked on the landing page wins. Pasting any Canvas link or the feed itself also sets the school.

**One smart paste box**: detects a feed URL (connect), a token (`1234~…`, token connect), a Canvas page link (explain: "that's a Canvas page, use the Calendar Feed link"), a course feed (`course_…`: "that's one class, use your own feed"), `webcal://` (fixed), Google sign-in links, truncated links. Each case has a one-line friendly fix.

**Deep link**: "Open my Canvas Calendar" opens `https://<school>/calendar` in a new tab; a tiny looping drawn demo shows the exact click (Calendar Feed link, bottom right, then copy).

## Steps (segmented progress)
Welcome (name, Terms line folded in) > School (pre-filled) > Connect (feed paste, other ways under "More ways") > Building your planner (animated assembly, live counts, 2 tap questions, AI first plan typed out with a local fallback) > Done (check + confetti, real Today preview, Open Docket, 3 one-time tips on Today).

Every step fits 1280x720, 1440x900, 390x844 with no scrolling. Desktop: split screen, question left, live preview right. Phone: one column, preview shrinks or hides.

## Not doing
No schema changes; no auto-polling of other providers; OAuth stays as-is until a key exists.
