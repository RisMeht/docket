# Canvas setup and motion verification, October 25, 2026

Existing Docket glass, typography, scenes and page layouts were kept. This was a component/interaction repair, using the installed taste skill, Emil Kowalski design engineering, and animation performance guidance. No new art direction or framework was introduced.

| Before | After | Why |
| --- | --- | --- |
| All connection tasks and a looping imitation video shown together | School selection first, then one short instruction at a time, plus a real narrated/captioned video on demand | Users can follow Canvas at their own pace |
| “Leave expiration blank” | Follow the school's required date/time and maximum lifetime | The supplied recording shows a 30-day limit |
| OAuth exposed only by an independent public build flag | Server availability, matched to the chosen school, in all three entry points | Avoid unavailable buttons and duplicate connection steps |
| Account-link callback used the sign-in path | Signed link intent stays bound to the current personal account | Connecting Canvas must not switch Docket accounts |
| CSS press scale plus Motion transform scale | One CSS press scale | Prevent double shrinking and release twitching |
| Fading the page and revealing blocks on arrival | Keep the waiting page readable, reveal arriving blocks once | Prevent glass ancestor fades and competing entrances |
| Pointer-dependent modal scale origin | Centered modal origin | A fixed window should open and close consistently |
| Collapsed rows automatically reopen after 2.5 seconds | Animation ownership and explicit cancelled-exit recovery | Prevent late row flashes |
| Hover lifts on touch and file links | Mouse-only decorative shop hovers, stable file/suggestion links | Avoid sticky touch states and moving click targets |

## Checks

- TypeScript, targeted ESLint and the production build were run. The unused assistant router was removed. The Google OAuth redirect uses an intentional full navigation to its server redirect endpoint, with a targeted lint explanation.
- Vitest: **229 tests across 23 files pass**, including 29 new address/OAuth checks covering state tampering, expiry, cancellation, replay, workspace changes, shared viewers, exchange rejection, refresh-token retention and school matching.
- Chrome at **1440, 768 and 390 px**: complete manual connection flow, no horizontal dialog overflow, visible Next actions, instructions don't advance by themselves, failed connection preserves token/step, repeated open/Escape/close, and school-matched OAuth choices.
- The 64-second video plays in Chrome with English captions, has a 1280×800 video track and narration audio, and pauses when closed. Contact-sheet review checked its rendered scenes. The source recording and its real token were not copied into public assets.
- Authenticated local sample account: five sidebar navigation changes preserve a window marker without full reloads; assignment window opens/closes; completing and restoring a task works without delayed resurrection; Comments and New Message do not overlap at desktop or phone widths; the orb hit area is 56 px; Inbox fits a phone; reduced-motion mode is checked. Sample account and fixtures are local only and removed after verification.
- Taste inspector at 1440/768/390: 0 failures for the login screen with explicit allowances for the established glass and shadows; one expected warning for the centered login form's empty outer space. Screenshots were reviewed. This is not a claim that every legacy screen passes every taste rule.

## Remaining external checks

Real Canvas approval and real token renewal require the school's administrator-issued developer key. No school credentials have been provisioned and no administrator message was sent. Phone-sized desktop Chrome checks do not replace a physical iPhone/Safari check, particularly for standalone app safe areas, keyboard behavior and native fullscreen video.

The preview belongs on the existing `redesign` test branch. Production and database schema changes are outside this batch.
