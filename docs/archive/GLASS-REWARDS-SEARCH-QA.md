# Glass, Rewards discovery and search QA

October 26, 2026. Release 1.15.0. Target: redesign / test.docketplanner.me.

## Changes

| Before | After | Why |
| --- | --- | --- |
| Shop instructions, section headings and captions sit over scenery | Continuous app reading glass plus shared Shop collection surfaces | Every app label has a stable contrast backing |
| League, Invites and Guides buried under More | Six visible Rewards destinations, plus direct Invites/Guides in More and search | Less hunting; keep one unified home |
| Search explicitly disables motion and changes height with content | Shared 400/320ms transition, fixed responsive height, retained closing results | Eliminate snapping and layout jumps |
| Phone search is only inside account menu | Visible phone search button and explicit close button | Make search easy to find and dismiss |
| New routes inherit custom-main scroll position | Pathname changes reset the custom scroller | New headings stay visible |
| Three separate setup text cards on landing | One illustrated automatic setup story and floating glass navigation | Demonstrate the workflow without requiring clicks |

## Validation

- 298 tests passed across 29 files; TypeScript, changed-file ESLint, optimized Webpack build and diff whitespace validation passed.
- Browser: Progress, Shop, My collection, League, Invite friends and Guide dashboard each open the expected section. Back returns to the prior section. Guide/Invite use one page h1 with embedded h2 headings.
- More exposes Invite friends and Guide dashboard directly; global search finds Guide dashboard. No sharing, message, claim, unlock or submission action was performed.
- Search at 1280px kept a 590.4px window while typing a query. Close showed `data-state=closed`, a 320ms transition and retained result text at the same height. Close button and phone launcher verified at 320px.
- Rewards navigation fits three columns on phones; all six destinations remain visible. Rewards title fits on one line at 320px. No document-width overflow at 320/390/768/1280.
- Woodland tested in light and dark modes: text rests on continuous glass and collection surfaces. Studio/light restored afterward. No giant animated blur was introduced. Reduced transparency/contrast/lite modes have solid reading floors.
- Calendar, Inbox and More navigation start with main.scrollTop=0; Calendar heading was visible at y=135px instead of clipped. Sidebar class shortcuts and fixed More/Settings are unchanged.
- Original landing hero and colorful artwork remain. New setup story is in the existing How it works section, uses timed opacity/transform changes and rests offscreen/hidden through the shared sequence hook. Phone story has no horizontal overflow. FAQ remains clickable.
- Initial missing icon export during development was corrected before validation; the build uses existing Solar ShieldCheck for League. No unresolved source diagnostics remain.

## Design references

Reviewed Apple’s macOS page (https://www.apple.com/os/macos/), Notion’s product page (https://www.notion.com/product) and Linear (https://linear.app/). Applied readable material hierarchy, direct navigation, product-led storytelling and restrained motion while preserving Docket’s own illustration system. User’s explicit glass preference overrides generic skill bans on glass.

Local screenshots are in `.taste-skill/contrast-shots/` (ignored QA artifacts). Responsive emulation does not replace physical-device, screen-reader or Safari certification. This release does not claim the Canvas limitations in CANVAS-READINESS.md are resolved.
