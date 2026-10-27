# AI routing

All AI features use Google first: assistant, Quick Add parsing, assignment
summaries and task steps. Google uses current Flash/Flash-Lite models because new projects cannot access
legacy 2.5 models. OpenRouter keeps the existing cheaper models and prompts.
Paid OpenRouter fallback is **off by default**. A saved OpenRouter key alone
cannot authorize spending. It is used only when `DOCKET_AI_PAID_FALLBACK=true`
is explicitly configured and Google fails, times out or returns unusable output. Tools execute after a valid model response; failover does not
repeat an already executed action.

## Activate

1. Create a key in [Google AI Studio](https://aistudio.google.com/apikey) from
   a project on the **Free** tier. Keep that project off paid billing to avoid
   Google charges. The API cannot tell Docket whether a key is on a paid tier.
2. Set **GEMINI_API_KEY** in Vercel's environment settings for the intended
   deployment. **OPENROUTER_API_KEY** can remain stored, but is unused unless
   the owner explicitly sets **DOCKET_AI_PAID_FALLBACK=true**. Never paste
   either key into chat, commit it or prefix it with NEXT_PUBLIC_.
3. Redeploy after saving the variable. Test on test.docketplanner.me first;
   do not deploy to production until authorized.

Without a Google key, AI is unconfigured unless paid fallback is explicitly
enabled with a router key. With Google alone, failures return a retryable 503
without contacting or billing OpenRouter.
Without either, AI routes report that AI is unconfigured.

## Limits and cost

- Google-only calls have a bounded recovery path: the assistant tries its Flash model, then Flash-Lite; small jobs try Flash-Lite, then the previous stable Flash model. At most two Google requests share the original deadline (12 seconds parsing, 20 seconds short text, 30 seconds per assistant round). The first gets at most half the remaining budget, capped at 10 seconds. No new timers, polling or paid calls run in the background.
- If paid fallback is explicitly enabled, the existing single-Google attempt reserves time for the router instead. The original request deadline covers both providers together.
- On Google 429, honor Retry-After (up to 24 hours), defaulting to a 60-second
  cooldown per model per warm server instance. Authentication and server errors
  also cool down. The alternate Google model remains usable during that cooldown. Network/timeout/unusable-output failures briefly cool down only the failed candidate. After the cooldown, the primary is tried again automatically. Authentication/payload errors do not retry another model with the same key or payload.
- Cooldowns are best effort across serverless instances, not a durable global
  quota counter. Google remains the authority on its shared project quotas.
- OpenRouter retries once on temporary failures or malformed responses, never
  after a successful reply or a permanent HTTP error. The assistant's existing
  recovery model is used only for cut-off replies and requires an OpenRouter key **and** explicit paid-fallback opt-in.
- DOCKET_AI_MODEL overrides the router model. A Google model override is also
  used directly (choose a model your project can access); a non-Google override keeps the default Google first attempt.
- The admin token list value includes free traffic; use the provider dashboards
  for actual spend. Fallback is paid and is not a monthly spending cap.
- Google free-tier requests may be used to improve Google's products. The
  privacy policy discloses this. See [pricing](https://ai.google.dev/gemini-api/docs/pricing),
  [billing](https://ai.google.dev/gemini-api/docs/billing) and
  [limits](https://ai.google.dev/gemini-api/docs/rate-limits).

## Local verification

`npx vitest run src/lib/ai-provider.test.ts` uses mocked HTTP responses and no
live keys or credit. GEMINI_API_URL and OPENROUTER_URL can point to local mock
endpoints for manual integration checks; do not set these in production.

## October 26 production diagnosis

The production deployment at revision `73696936c912ef9eaed3fce07dfe39646c1b1a66`
already had Gemini configured. Sanitized runtime logs show Google HTTP 503
responses followed by OpenRouter completions; a later request completed on Gemini.
This was automatic paid failover during upstream overload, not a missing Google
integration. This patch disables that spending by default and keeps the existing
Google integration. Google project billing tier still determines whether direct
Google calls use its free quota. No keys were displayed or changed.


## October 26, repeated busy replies on test

Logs from test.docketplanner.me confirmed repeated primary HTTP 503 failures with paid fallback disabled. Disabling spending alone did not provide Google-to-Google recovery: the single primary was skipped during its cooldown, so subsequent questions could fail without an upstream request. Added one alternate Google model within the original deadline, preserved tool history, removed custom sampling parameters for current Google models, and included the model identifier in sanitized status/success logs. This allows verifying which model recovered without logging prompts, user records, credentials or error bodies.

The assistant error is a local neutral notice and retains the unsent draft. The temporary red full-panel error rim is removed. No credential or billing settings changed. A local key extraction health-check attempt was rejected by automatic approval review; it was not retried through another route. Live verification uses the ordinary deployed assistant instead.

### Live recovery verified

The test alias was READY on code commit `5ee3f97`. A fresh signed-in browser conversation successfully answered a capabilities question and a read-only question about tomorrow’s assignments; names/count/due times matched the Today list. Sanitized runtime logs confirmed primary `TimeoutError`, `paidFallback: false`, followed by a `gemini-3.5-flash-lite` completion. This was a real model reply, not the deterministic greeting. No assignment state changed, credentials were not extracted, and no OpenRouter completion appeared in the verification logs. Proof is saved locally under ignored `.taste-skill/google-recovery/live-answer.jpg`.
