# Production-paced motion, October 26, 2026

The user rejected v1.11.2 as far too slow and explicitly selected production (`docketplanner.me`) as the preferred animation reference. This supersedes the slower timing requirement in `CALM-MOTION-QA.md`.

## Reference and implementation

Production was inspected directly in its signed-in browser UI, including opening/closing an empty New Task window and opening/closing the account menu. No task, assignment, setting or student data was changed.

Production reference deployment: `dpl_8TLJCG4NHyNnavdWAavBovuj2EY6`, ready production target. The observed window entrance is 400ms with `cubic-bezier(.23,1,.32,1)`; the menu entrance is 260ms. Production source also confirms 320ms standard window exits, 200ms menu exits, 420ms page settles and 340ms tab arrivals.

The shared contract now follows that familiar pace:

| Interaction | v1.11.2 experiment | Revised |
| --- | --- | --- |
| Window open / close | 680 / 520ms, symmetric slow start | 400 / 320ms, immediate ease-out response |
| Menu open / close | 440 / 360ms | 260 / 200ms |
| Content / page settle | 600 / 680ms | 340 / 420ms |
| Row/section layout | 600ms | 400ms, production's symmetric collapse curve |
| Hover / tooltip | 240ms | 160ms |
| Confirmation / hold | 720 / 1200ms | 480 / 850ms |
| Phone selection settle / grab | 620 / 620ms | 420 / 300ms, no overshoot |

Page/tab surface reveals return to production's very light initial opacity (0.96) and 3–4px travel, removing the more conspicuous fade introduced by the slow experiment. The submission check completes within its shorter confirmation hold.

The previous structural improvements remain: retargetable window/menu transitions, preserved dialog content during exit, cleanup synchronized with the exit duration, smooth writer instructions, restrained nonbouncy controls, single-owner reply arrivals and no glass-ancestor page fade. Calmness should come from this continuity and restraint, not another blanket slowdown.

## Verification

- Compared the production UI with the local preview. Computed preview values: window 0.4s open / 0.32s close and account menu 0.26s open, using the production ease-out family.
- Closing New Task and Plan Tonight keeps their content attached during the 0.32s exit. No form submission or planning save was performed.
- TypeScript, changed-file ESLint and 254 tests across 26 files pass.
- Optimized production build passes; local SQLite Prisma client restored afterwards.
- The extensive v1.11.2 reversal, submission and responsive checks remain documented separately. They were not all rerun for this timing-only adjustment; no network/data/submission logic changed.

This release is published to `redesign` / `test.docketplanner.me` only. Production remains the user's comparison reference and is not promoted without an explicit instruction.
