# AI routing

All AI features use Google first: assistant, Quick Add parsing, assignment
summaries and task steps. Google uses current Flash/Flash-Lite models because new projects cannot access
legacy 2.5 models. OpenRouter keeps the existing cheaper models and prompts.
OpenRouter is used only if the Google request fails, times out or returns
unusable output. Tools execute after a valid model response; failover does not
repeat an already executed action.

## Activate

1. Create a key in [Google AI Studio](https://aistudio.google.com/apikey) from
   a project on the **Free** tier. Keep that project off paid billing to avoid
   Google charges. The API cannot tell Docket whether a key is on a paid tier.
2. Set **GEMINI_API_KEY** in Vercel's environment settings for the intended
   deployment. Keep **OPENROUTER_API_KEY** as the paid fallback. Never paste
   either key into chat, commit it or prefix it with NEXT_PUBLIC_.
3. Redeploy after saving the variable. Test on test.docketplanner.me first;
   do not deploy to production until authorized.

Without a Google key, the existing OpenRouter setup keeps working. Without an
OpenRouter key, Google works alone and reports unavailability when exhausted.
Without either, AI routes report that AI is unconfigured.

## Limits and cost

- A Google inference is attempted once, with at most 6 seconds for task parsing
  or 10 seconds for other features. The original request timeout covers both
  providers together.
- On Google 429, honor Retry-After (up to 24 hours), defaulting to a 60-second
  cooldown per model per warm server instance. Authentication and server errors
  also cool down. After the cooldown, Google is tried again automatically.
- Cooldowns are best effort across serverless instances, not a durable global
  quota counter. Google remains the authority on its shared project quotas.
- OpenRouter retries once on temporary failures or malformed responses, never
  after a successful reply or a permanent HTTP error. The assistant's existing
  recovery model is used only for cut-off replies and requires an OpenRouter key.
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
