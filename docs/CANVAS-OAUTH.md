# Connect Canvas without copying a token

Docket now implements Canvas's OAuth authorization-code flow for **sign-in, onboarding, and Settings → Connections**. Students choose their school, select **Continue to Canvas**, approve Docket on Canvas, and return with classes connected. The access and refresh tokens stay on the server, encrypted at rest. Docket refreshes expiring OAuth access tokens when used, including the original callback URI in the renewal request. Existing encrypted refresh tokens remain readable.

## What Rishaan needs to do

1. Ask the school's **Canvas administrator** for a Canvas **API Developer Key** for Docket. A student account cannot create this key. An LTI key is a different kind of key and does not replace it.
2. Have the administrator enable it and register these callback URLs for the environments they approve:
   - Test: `https://test.docketplanner.me/api/auth/canvas/oauth/callback`
   - Live: `https://docketplanner.me/api/auth/canvas/oauth/callback`
3. In Vercel → Docket project → Settings → Environment Variables, enter the values below. Apply them to the test deployment's environment first. **Enter the secret there, not in chat, code, or an email draft.**

   | Variable | Value |
   | --- | --- |
   | `CANVAS_OAUTH_BASE_URL` | `https://nuevaschool.instructure.com` for Nueva |
   | `CANVAS_OAUTH_CLIENT_ID` | The key's client ID from the administrator |
   | `CANVAS_OAUTH_CLIENT_SECRET` | The key's client secret |
   | `CANVAS_OAUTH_SCOPES` | Optional space-separated scopes approved by the administrator, if using a scoped key |

4. Redeploy the test branch. Choose Nueva in Docket's Canvas setup. It should offer **Continue to Canvas**, without a token field.
5. Approve access using a test account, verify the correct Docket account stays signed in, check courses/assignments and Settings, and verify access still works after the access token renews. The administrator must enable the key; filling in environment variables alone cannot authorize it.

No separate `NEXT_PUBLIC_CANVAS_OAUTH_ENABLED` flag is needed. Docket reads availability from the server and offers OAuth only when the selected school matches the configured school. Other schools continue to see the existing manual-token setup. The current configuration supports **one school's credentials per deployment**; a school registry would be a separate expansion.

## Message you can give your Canvas administrator

A ready-to-send, friendlier email for Nueva’s technology team is in [EMAIL-TO-NUEVA-TECH.md](EMAIL-TO-NUEVA-TECH.md). It asks for a small reviewed pilot, states the write features honestly, and includes both callback URLs. No email has been sent.

### Short technical version

> I'm building Docket, a student planner that connects to our school's Canvas. Could you create and enable a Canvas API Developer Key for it so students can sign in through Canvas and approve access, instead of manually creating an access token?
>
> Please register `https://test.docketplanner.me/api/auth/canvas/oauth/callback` for testing and, when approved, `https://docketplanner.me/api/auth/canvas/oauth/callback` for the live site. Please share the client ID and secret through a secure channel.
>
> Docket imports a student's courses, assignments, submissions, grades and course content. Student-initiated features can also submit work, reply to discussions and messages, and mark work complete. We can agree on the allowed scopes; Docket will only be able to use the access you approve. For scoped keys, please also enable Canvas's “Allow Include Parameters” option so assignment submissions and other included data load correctly.

This is a prepared request. No message has been sent.

## Scopes and public rollout

If the key requires scopes, set `CANVAS_OAUTH_SCOPES` to the exact approved Canvas scope strings. Canvas rejects an OAuth request without scopes when the key requires them. Scope names use Canvas's documented endpoint templates, not concrete course IDs or the gateway's regular expressions. Start by agreeing on the features the school approves, then choose the corresponding scopes from Canvas's developer-key editor. Docket's requests are in `src/lib/canvas/client.ts`, the rest of `src/lib/canvas/`, and the live gateway allowlist in `src/lib/canvas/gateway.ts`.

Canvas explicitly requires OAuth for multi-user integrations. Its documentation describes manually generated tokens as a testing mechanism and says asking other users to generate tokens for an app violates its API policy. The simplified token tutorial preserves Docket's existing fallback for testing; it is not a substitute for approved OAuth in a public rollout. Automatically generating personal tokens or borrowing the official Canvas mobile app's credentials is not the supported solution.

For multiple schools, Instructure also offers global developer keys. A global key still needs to be enabled by each school's administrator. The current Docket configuration does not yet implement a multi-school registry.

## Verification and limits

The code validates signed, 10-minute OAuth state, consumes the state cookie on return, binds a connection to the signed-in personal workspace, rejects shared-workspace connection attempts, and stores refresh credentials. Cancelling approval leaves the existing connection alone. Live school approval and real token renewal need the administrator-issued key; local tests use mock Canvas responses and do not authorize the real school.

The fallback video is narrated and captioned, uses isolated real Canvas controls from the supplied recording and example Docket/token screens, and contains no real personal access token or account details. Date and time have separate instructions; “Watch this step” starts at the matching chapter. Its editable storyboard and narration are in `scripts/canvas-tutorial/`; shipped files are in `public/help/`.

Sources, checked October 25, 2026:

- [Canvas OAuth overview and manual token policy](https://developerdocs.instructure.com/services/canvas/oauth2/file.oauth)
- [Canvas OAuth endpoints](https://developerdocs.instructure.com/services/canvas/oauth2/file.oauth_endpoints)
- [Local/global developer keys and school enablement](https://developerdocs.instructure.com/services/canvas/oauth2/file.developer_keys)

### Recording submissions (v1.20)

For native audio/video submissions, a scoped key additionally needs the Canvas developer-key scopes for `GET /api/v1/services/kaltura`, `POST /api/v1/services/kaltura_session`, `POST /api/v1/media_objects`, and the existing `POST /api/v1/courses/:course_id/assignments/:assignment_id/submissions`. Agree on these with the school and use the exact strings in its developer-key editor. No new environment variable or database migration is required. A school without an enabled/accessible Canvas media service cannot accept this flow; Docket preserves the local draft and offers Save a copy.

Validate with a school-approved test assignment: voice and camera capture, saved file, teacher-visible playback, resubmission, locked assignment, permission denial, network failure/retry, and revoked OAuth. Code and mocked tests do not establish school approval or universal Canvas feature parity.
