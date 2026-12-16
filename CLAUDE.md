@AGENTS.md

## New features
- A new feature is on for everyone by default, for existing and brand-new accounts. Defaults live in code (prefs default to on), so nobody needs a backfill to get it.
- **Exception: games and seasonal effects are opt-in (Fun mode).** Rewards, XP, gems, streaks, quests, leagues, friends, shop, pets, the holiday event, Christmas lights/snow only show when `useFun().fun` is true (`lib/fun-mode.ts`), and their code loads only then (dynamic imports). Simple is the calm default for new accounts.
- A SiteFlag is only a temporary rollout: add it to `lib/rollouts.ts` (so it shows in Admin > Site > Switches), note who owns it and when it comes out, and delete the flag code once it's on for everyone.
- No owner-email or admin-only paths for student features (`isAdminEmail` is for the admin dashboard only).
- Before calling it done, check it as a fresh non-admin account (see `src/test/fresh-student-access.test.ts`) and add the feature there.

## Working modes (permanent rule)
- **Default: Rishaan is around.** Ask (AskUserQuestion) before big or irreversible decisions. Don't do random stuff that wasn't asked for.
- **"overnight" or "sleep": he's gone.** Work independently: decide, log every decision and open question in HANDOFF.md, never wait for him, never touch `main`, keep going through the plan until it's done or context runs low (then merge what's done and write down what's left).
- **"back": stop at a clean point.** Give a short summary (done, decisions made, questions waiting), ask the waiting questions, and wait. If he says "overnight"/"sleep" again, continue independently.

## Production is look-only (permanent rule)
- On docketplanner.me (and any production data), only look: read pages, logs and admin views. Never click anything that changes Rishaan's account or data (Reconnect, Save, Delete, settings toggles, sign-ups, sends) unless he explicitly asks for that exact action.
- To check a change that needs clicks, do it locally or on test with test accounts.
