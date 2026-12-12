# Canvas connect funnel (Nov 11 - Dec 11, 2026)

Read-only production data (`User`, `CanvasConnection`, `SyncLog`, `PageView`, `UserActivityDay`, settings JSON), Vercel request logs (Dec 9-11, the oldest kept) and a walk-through as a new student on test.docketplanner.me (logged out of Canvas, no extension, 1280x800 and 375x812). 54 real signups (test, example and owner accounts left out).

| Step | Students | Of signups |
|---|---|---|
| Signed up | 54 | 100% |
| Reached onboarding (took terms or set a state) | 45 | 83% |
| Canvas key saved | 28 | 52% |
| Classes loaded (first sync) | 27 | 50% |
| Opened Today | 33 (26 connected, 7 not) | 61% |
| Came back day 2 | 24 (23 connected, **1 of 26 not**) | 44% |
| Came back day 7 (34 old enough) | 18 (**all connected; 0 of 12 not**) | 53% |

Not tracked before today, so not countable: school found, connect step shown, extension detected, Allow tapped, bookmark vs manual, Building done (the setup screens log no page views and analytics only go to Vercel). Every way saves as `token`, so the way is inferred: about 9 keys with a 120-day life (extension, bookmark or the default manual date), 11 with 28-29 days (schools that cap keys), 4 with none (manual). Logs Dec 9-11: 6 bookmark hand-offs (5 claimed, 1 claim refused: not signed in to Docket in that tab), 12 manual-key attempts with 9 refused by Canvas, and 3 first full syncs cut off by the 60 s server limit after the key was saved (classes were in; the rest came with the next sync).

**Where they go:** desktop 33, phone 1, tablet 0 among students who opened the app; the 20 who never did left during setup, device unknown. Browser was never recorded. By school: Providence (providenceschools.org) 11 signups, 6 connected (all on providencepsd.instructure.com); Nueva 10, 6; gmail 12, 3; Trinity Prep 5, 5; UCFSD 5, 4. By week: Nov 11-19 7/11, Nov 20-30 3/6, Dec 1-7 13/19, Dec 8-11 5/18.

## Top causes, by students lost (26 never connected)
1. **Left during setup without connecting: 19 (35% of signups).** 18 never opened a single page of the app. In the walk-through: the screen says "in one click" but starts with "install an extension, then come back" and "Way 1 of 3"; no word on safety; "Continue without Canvas" sits on every step; reloading sends you back to Welcome and forgets your school; phones get the hardest way (make a key in Canvas settings) with no "finish on a computer"; on a phone the bottom bar covers the key note.
2. **Skipped into an empty app: 7 (13%).** After "Continue without Canvas" a 2-minute tour starts, then the Holidays pop-up, then Today says "You're all clear. Nothing is due" and "You're done for the week": false for someone with no Canvas, and nothing on the page asks them to connect. 1 of 7 came back the next day, 0 by day 7.
3. **Wrong school guessed from the email: 6 (overlaps 1 and 2).** providenceschools.org guesses providenceschools.instructure.com, a different Canvas ("Providence Public School District"); every Providence student who connected uses providencepsd.instructure.com. 5 of 11 Providence signups never connected; one tried 4 keys in a row on Dec 9 (all refused, wrong address), then skipped. seq.org guesses seq.instructure.com, a state agency in Mexico (real one: sequoia.instructure.com). The "found it from your email" line also shows when nothing was found.
4. **Refused keys with no clear next step.** Canvas refused 9 pasted keys (wrong school or half-copied key); the message said only "Canvas rejected this API token".

Connecting is what keeps students: 82% of connected students were back by day 7 against 0% of the rest.

## Extension
The Chrome Web Store serves **1.2.0** (`GNEDEHIAFAIEHAOCMNHBMHPKMOCDEJEB_1_2_0_0.crx`, checked Dec 11), the same as `extension/manifest.json` (the 1.1.2 in the brief is older). 1.2.0 supports one-click connect and quiet renew, so nothing needs publishing. Old installs (below 1.1.0) are detected and sent to the bookmark (see `docs/EXTENSION_RELEASE.md`).
