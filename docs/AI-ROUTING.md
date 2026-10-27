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

- Google-only calls use their full bounded timeout: 12 seconds for parsing,
  20 seconds for short text and 30 seconds per assistant round. When paid fallback
  is explicitly enabled, Google gets at most 6/10 seconds to reserve time for it.
  The original request deadline covers both providers together.
- On Google 429, honor Retry-After (up to 24 hours), defaulting to a 60-second
  cooldown per model per warm server instance. Authentication and server errors
  also cool down. After the cooldown, Google is tried again automatically.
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
