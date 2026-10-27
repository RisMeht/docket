# Selective glass, Google routing and landing polish

October 26, 2026. Supersedes the page-wide glass decision in GLASS-REWARDS-SEARCH-QA.md.

## User correction

Production’s separate floating glass cards are the reference. Glass belongs behind text/content and controls; the scene between cards must remain open. The original illustrated landing hero must survive. Notion and Linear inform the product storytelling and spacing, not replacement branding.

## Changes

- Removed the final continuous `.content-scrim` reading-material rule, its extra margin/radius and transparency/performance overrides. The existing light scene wash remains. Actual reading cards, Rewards collection groups and control/navigation glass remain.
- Kept all six Rewards destinations visible, full sidebar classes and bottom More/Settings.
- Hero retains the cycling headline, student, plane and hand illustrations. Reduced desktop top padding by 16px and product-preview gap by 16px.
- Enlarged the existing Today and submission demos into two responsive product chapters. Supporting colorful illustrations remain. Samples are labeled and submit no real work. Demo progress uses transform/opacity, rests offscreen and respects the existing pause/reduced-motion controls. FAQ still opens/closes on click.
- Google-only AI by default. Saved router credentials do not authorize spending; fallback needs explicit `DOCKET_AI_PAID_FALLBACK=true`. See AI-ROUTING.md for live diagnosis and model/tier documentation.

## Validation

- Routing tests: 48 passed, including Google 401/403/404/429/500/503, invalid output, network/timeout failures, cooldown recovery and paid-model recovery attempts. Default paths made zero router requests.
- Full suite: 315 tests / 29 files passed. TypeScript and changed-file ESLint passed. Optimized production build passed; local SQLite Prisma client restored. Release/changelog consistency tests passed after the version bump.
- Browser: Today and Rewards inspected over Ridgeline, the same scene family as the user’s production screenshot. Open scene visible between cards; text retained its local surface. Rewards checked at 390px, no horizontal overflow. Local fixture only, no real Canvas submissions or purchases.
- Landing inspected at 1280, 768, 390 and 320px. No document overflow at those widths; product text/demo panels remained readable. FAQ toggled open and closed at 320px. Hero, feature art and supporting cards retained. Browser-local Studio theme restored after scenic checks.
- Proof screenshots in ignored `.taste-skill/selective-glass/`: hero.jpg, features-desktop.jpg, today.jpg, rewards.jpg, plus final viewport evidence.
- Browser checks use CUA; no separate browser-driving inspector was run. The existing brand intentionally retains its illustrations, capsule headline, colored cards, glass navigation and floating-interface shadows. No new external imagery or dependency.

## Visual review

The old full-page material erased scene depth. Removing it restores a clear hierarchy: scene, separate reading card, local controls. Rewards remains readable without giving the full page a white sheet.

The original landing gave important product tasks differently sized small cards. The revision gives Today and submission a full chapter each: concise explanation on one side, a readable automatic example on the other. The phone composition stacks explanation then example, with equal margins. Notion’s direct typography and illustration personality and Linear’s product-scale examples informed the change; Docket keeps its own assets and palette.

Remaining limits: this is a targeted correction, not certification of every app page. No physical-device/Safari run or real-school submission was performed. Google’s free tier depends on the owner’s Google project billing tier; using a direct key alone cannot establish that. Production remains on its existing deployment until an explicitly approved deployment of the billing patch.
