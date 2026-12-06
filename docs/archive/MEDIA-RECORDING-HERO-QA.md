# Native recording submissions and hero scroll

October 27, 2026 · v1.20.0 · redesign/test only

The reported media-recording Canvas exit now has a native Record panel. Audio is the default; camera is optional. Nothing requests device access on mount. A student explicitly records or chooses a file, reviews it, and separately turns it in. The browser captures up to 20 minutes; saved files can be up to 500 MB. Recordings are stored in the existing local IndexedDB draft store. This is device-local recovery, subject to browser storage availability, not cloud backup. Save a copy is available.

Transport uses the official Canvas Services API and media registration protocol used by Canvas’s student app. Each upload request is capped at 3 MB; retry offsets are absolute. Encrypted, authenticated tickets are user/assignment/connection-bound and expire after one hour. Media host URLs are checked against the network guard with redirects rejected. The media session never appears in a URL or plaintext browser payload. Finalization verifies the full byte count, registers the canonical Canvas media ID, and submits it as media_recording. Local completion happens after the ordinary Canvas submission response. Failures preserve the device draft.

Protocol references (API facts, independently implemented TypeScript):

- https://developerdocs.instructure.com/services/canvas/resources/services
- https://developerdocs.instructure.com/services/canvas/resources/submissions
- https://github.com/instructure/canvas-ios/blob/master/Core/Core/Features/AudioVideo/APIMediaComment.swift
- https://github.com/kaltura/developer-platform-docs/blob/master/documentation/VPaaS-API-Getting-Started/Getting-Started-VPaaS-API.md

## Verification

- Unit tests cover ticket opacity, cross-user/assignment/connection rejection, expiration/tampering, unsafe hosts, disabled school services, JSON API errors, chunk boundaries/resume flags, lost final acknowledgements, incomplete uploads and canonical audio/video submission IDs.
- Client transport tests cover retrying the same offset, acknowledged progress only, wrong-byte rejection and permanent failures. Submission-history tests preserve safe playback URLs and reject unsafe protocols.
- Local browser: disposable Perf Test assignment temporarily set to media_recording. Chose a synthetic one-second silent WAV. Playback loaded (readyState 4, duration 1), Save a copy and Turn in recording appeared. Closed/reopened with a page navigation; recording recovered. Checked 390×844: no horizontal overflow. Cleared the sample draft and restored the exact original fixture fields. No real student recording, microphone/camera permission or Canvas submission was performed.
- Hero: compared Notion and Linear’s live pages. Restored original scroll handoff on a stationary stage: 4 degrees to zero, scale .985 to 1, original damped spring. DOM measurements show intermediate matrices, flat scale 1 at the reading position and reversal on scrolling up. The same film loads at 2880×1492. Desktop has no horizontal overflow. Footer Pause animations was exercised: transform became none and the movie paused, then the preference was restored. Reduced motion uses the same useLandingMotion gate.

- Validation: 347 tests across 33 files, targeted ESLint, TypeScript and the optimized production build passed. Local SQLite Prisma client restored after the build.

## Remaining validation

A school-approved test must still verify real microphone/camera capture, Safari capture formats, interrupted uploads and teacher-visible playback against that school’s enabled media service. Scoped OAuth keys need the service/session/media-object endpoints in addition to the existing submission scope (see CANVAS-OAUTH.md). Native media support does not establish complete Canvas parity: New Quizzes, protected assessments, external/LTI tools and annotation still have documented limitations. Never remove necessary exits merely to claim parity.
