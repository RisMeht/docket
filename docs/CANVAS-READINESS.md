# Canvas workflow reliability and launch readiness

Updated October 27, 2026. The product goal is a complete, simpler student interface for Canvas. This is a scoped reliability audit and repair, not a certification that all Canvas features or every device have been tested.

## Repaired in v1.10.2

| Reported problem or audited risk | Result |
| --- | --- |
| Assistant says an old informational Quest item is missing while Today says 0 | The assistant receives the exact shared Today missing count. Past informational items are not fed in as upcoming tasks. Conflicting date-based prompt advice is removed. A fresh hello returns a greeting without generating a workload claim. |
| Missing count calculated from a capped/recent preview | Count covers all visible active-course assignments; preview is separate, with missing work first. Missing tools use both missing and overdue, like Today. |
| URL/file/text controls disappear for graded work without a submission | Submission capability is checked separately from grading and the personal done checkbox. Actual turn-in evidence is a timestamp or submitted/review state. |
| Reopened submitted work can lose the Turned in panel | A real submission stays recognized, independently of a local planning override; supported resubmission remains available. |
| Late, closed, not open and excused work look interchangeable | Only lock/unlock restrictions close the input. Closed/not-open/excused/unknown-method states have explicit copy. Fresh live details can clear old lock times. |
| Switching deep-linked assignments reuses draft and comment state | Detail instances are keyed by assignment. Private notes flush to their original assignment before unmount. |
| Delayed submission completes after another assignment opens | Old completion callbacks refresh data without closing the new assignment or touching its draft. |
| Successful submission draft reappears | Successful submissions prevent pending autosave and unmount cleanup from re-saving cleared drafts. Failed submissions retain the draft. |
| Full descriptions/syllabi/bodies repeatedly sent into assistant context queries | Snapshot selects only the fields actually used, while counting all relevant statuses. No polling was added. |

## Verification

Unit checks cover the screenshot's old informational item, stale missing flags on done/excused work, real overdue work older than 30 days, hidden work, preview truncation, combined Missing filtering, greetings, graded/no-submission URL capability, real submissions and manual overrides, offline methods and exact lock/unlock boundaries.

Browser fixtures belong to a disposable **local SQLite account**, never a real student's Canvas account. URL submissions are mocked; the checks must not submit student work or spend AI credit. Coverage includes link/file/text controls, marked-done work, real prior submissions and Submit again, informational/excused/closed/not-open states, cross-assignment draft/private-note isolation, failure retry, and clearing a successful draft. The matrix passes at 1440px and 390px; screenshots were reviewed, and five client-side navigations keep the document alive. All 249 unit tests in 25 files pass. TypeScript, targeted ESLint and the production build also pass. This does not establish real-school end-to-end success.

## October 28 coverage audit

What a student can do inside Docket today, checked against the code (`src/lib/canvas/gateway.ts` allow-list and the components that use it):

| Workflow | In Docket | Notes |
| --- | --- | --- |
| Turn in files, text, links, audio/video recordings | Yes | Recordings need the school's Canvas media service. |
| Graded discussions | **Yes (new)** | The assignment window shows the live thread with a reply box. Posting counts as the submission. Previously it sent students to Canvas. |
| Discussions and announcements (reply, nested reply, like, delete) | Yes | `live-thread.tsx` |
| Classic quizzes (start, autosave answers, flag, submit, score) | Yes | 11 question types. |
| New Quizzes, lockdown-browser quizzes, file-upload quiz questions | No: external | New Quizzes run as an LTI tool inside Canvas, and Canvas doesn't expose taking them through its API. Docket explains this and links straight to Canvas. |
| External tools (LTI assignments) | No: external | They need a launch inside a Canvas session. Same one-tap link. |
| Peer reviews, rubrics, multiple attempts, submission comments | Yes | `peer-reviews.tsx`, assignment facts, comments. |
| Modules, pages, files, syllabus, people | Yes | Opened in Docket's own viewer. |
| Inbox messages (read, reply), grades, calendar | Yes | |

The assistant's instructions said quizzes and discussion replies needed Canvas. They now list what Docket handles and name only New Quizzes, lockdown quizzes and outside tools as Canvas-only.

**Verification of the graded-discussion change:** in the local browser, with stand-in Canvas responses for the assignment, thread and profile, on a temporary local QA assignment (removed afterwards). The window shows "Post in the discussion", the classmate's reply and the composer, and the Canvas fallback card is gone. Not yet verified against a real school's graded discussion. Posting there should be checked once on a test course before relying on it.

## Remaining launch gates

- **School-approved OAuth:** code is implemented; administrator-issued credentials, agreed scopes, a real school approval/refresh/revocation test and rollout approval are still needed. See `CANVAS-OAUTH.md` and `EMAIL-TO-NUEVA-TECH.md`. Manual token setup is not the public-rollout solution.
- **Feature parity:** current native submission transport supports files, text, URLs and audio/video recordings through the school’s Canvas media service. The new recording flow is tested with mocked services and a synthetic local playback/draft fixture; a real school upload and teacher-visible playback still need validation. The code still has Canvas exits for New Quizzes, some classic quiz question types, lockdown-required assessments, external/LTI tools and annotation workflows. Discussion assignments also need a direct connection to Docket’s existing discussion interface. These are actual implementation gaps; removing the links would conceal them rather than implement parity.
- **Large upload fallback:** the browser can upload directly to Canvas storage, but blocked direct uploads over the server relay limit still require a different route. Exercise real school CORS/storage behavior and failed/retried uploads before claiming complete upload coverage.
- **Real account matrix:** verify rubric grading without a submission, revised/locked assignments, multiple attempts, discussions, comments/attachments, peer reviews, disabled permissions, expired/revoked credentials, instructor edits and multiple schools. Do not change or submit real student work as a test without explicit authorization.
- **Device/accessibility:** physical iPhone/Safari and Android, keyboard/screen reader, zoom, long content, offline recovery and reconnection remain distinct checks. Phone-sized desktop Chrome does not replace them.
- **Operations:** load/cost checks against the actual hosting/database limits, observable sync/submission failures, recovery/backup practice and a small school-reviewed pilot are required before a broad launch. Preserve the existing query-size, polling and API-budget guardrails in `HANDOFF.md`.

Production publication follows the saved explicit-approval rule. A successful test deployment does not establish that the live alias contains this release.


API reference: Canvas models [grading, submission timestamps and missing status as separate fields](https://developerdocs.instructure.com/services/canvas/resources/submissions). Docket now distinguishes turn-in evidence from the grade and its own planning checkbox in the submission panel.
