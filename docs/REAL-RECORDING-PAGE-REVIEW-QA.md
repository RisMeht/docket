# Real recording, automatic themes and page review (v1.19.0)

## Open quality follow-up

The user subsequently rejected the 1280px recording as soft on Retina. This remains unresolved. Removed the video frame’s perspective/scroll scaling to avoid adding an extra resampling layer, but this does not replace a higher-resolution source. A separate sample-only Chrome recording window is awaiting user permission; the browser management capability explicitly requires permission to create a window. Native capture can provide 2942px imagery. Do not claim the interim recording fixes Retina quality.

## Latest decisions

The user rejected the extra Today filter, the scroll-pinned theme carousel, the screenshot slideshow and the illustrated HTML hero. Those choices supersede v1.18. The filter and its helpers were removed. Today keeps the familiar tabs, class links and compact sidebar.

The hero is now an actual recording of Docket's real production build, using synthetic local sample data. It shows Today, opening the real assignment window, the Files/Write/Link editors, closing, Calendar and returning to Today. No work was submitted, no real student data was published, and the local fixture was restored afterward. This is no longer a recreated product UI or a sequence of four still screenshots.

The recording is 1280×800, 19.3 seconds, H264/30fps encoded, approximately 2.7MB. Capture used CUA screenshots with actual timestamps (~13 captures/second); encoding temporally blends adjacent captured frames and adds a cursor matching the actual click targets, with a half-second loop blend. Do not claim native 30/60fps source footage. `scripts/encode-app-recording.swift` takes the capture folder's manifest and the output path. The old screenshot-slideshow renderer was removed to prevent accidentally restoring it.

The theme rail now runs continuously on its own with a 48-second linear loop over two identical sets. There is no sticky section, vertical pinning or scroll interception. It pauses offscreen, in background documents and with the labeled footer control. Reduced motion keeps four previews in a native horizontal rail. Images/artwork are Docket's own.

## Student app review

Reviewed all 22 main student routes at desktop and 390px: Today, Calendar, Inbox, Classes, one class, Grades, Notes, Rewards, More, Settings, My files, Starred, Missing, Upcoming, Done, Hidden, Recent activity, Insights, Office hours, Invite, Guide dashboard and What's new. Saved per-page screenshots and metrics in ignored `.taste-skill/page-review/` and `page-review-phone/` and inspected contact sheets. All 22 had no document horizontal overflow at both sizes. Initial loading states appear in some quick captures; this is a layout review, not a full live-school feature certification.

Changes based on that review:

- Account settings now open with Profile, rather than putting a large Guide desk ahead of the name/timezone controls. Guide benefits and feedback remain under App & help; Guide dashboard remains in Rewards/More.
- Files, Office hours and Recent activity now offer a clear Connect Canvas action. Users do not have to follow a written Settings → Connections path.
- Recent activity distinguishes a missing connection from a failed request. Network/server failures get a retry instead of an inaccurate token instruction.
- Kept existing page widths for reading/list/board tasks, long sidebar classes, bottom More/Settings and prominent six-destination Rewards navigation. No page-wide glass sheet was added.

## Verification

- 328 tests / 30 files pass after removing the rejected filter tests. Changed-file ESLint and TypeScript pass. Optimized production build passes, SQLite client restored.
- Real hero playback verified in the browser: duration 19.3, readyState 4, currentTime advancing, paused false, no media error. Poster is a frame from the same real app recording.
- Source guardrails: muted/inline loop, offscreen/background pause, save-data/reduced-motion poster fallback, no real submission call in marketing code.
- Theme loop verified through computed animation/play state and changing transform without user scrolling. No sticky/pinned wrapper remains.
- Settings Profile is first at phone width; new connection notices fit their cards. No captured console errors in the student-route desktop review.

No production database changes, account credentials, real Canvas submissions or purchases. Test deployment only. Physical-phone/Safari certification and complete Canvas feature parity remain outside this check.
