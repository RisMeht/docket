// Server-only transport shared by every AI feature. Keep keys out of client code.
const GOOGLE_URL = "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions";
const ROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";

// Best effort per warm server instance; no database writes or background polling.
const cooldowns = new Map<string, number>();

export class AiUnavailableError extends Error {
  constructor() {
    super("AI is temporarily busy. Please try again in a moment.");
    this.name = "AiUnavailableError";
  }
}

/** A saved router key is not permission to spend credit. */
export function isPaidAiFallbackEnabled(): boolean {
  return process.env.DOCKET_AI_PAID_FALLBACK === "true" && Boolean(process.env.OPENROUTER_API_KEY);
}

export function isAiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY || isPaidAiFallbackEnabled());
}

function retryDelay(value: string | null): number {
  const seconds = Number(value);
  const delay = value && Number.isFinite(seconds) ? seconds * 1000 : Date.parse(value ?? "") - Date.now();
  return Number.isFinite(delay) && delay > 0 ? Math.min(delay, 86_400_000) : 60_000;
}

/** Try Google once. Paid failover requires an explicit deployment opt-in. The supplied reader
 * validates output before accepting it, so blank/malformed replies also fail over.
 * freeModel is omitted for an explicit non-Google recovery model. */
export async function requestAi<T>(
  body: Record<string, unknown>,
  read: (data: unknown) => T,
  timeoutMs: number,
  freeModel?: string,
): Promise<T> {
  if (!isAiConfigured()) throw new Error("AI is not configured");
  const deadline = Date.now() + timeoutMs;
  const allowPaid = isPaidAiFallbackEnabled();
  let lastError: Error = new AiUnavailableError();
  if (process.env.GEMINI_API_KEY && freeModel && (cooldowns.get(freeModel) ?? 0) <= Date.now()) {
    try {
      // Google's compatibility API has its own thinking option. Sending the
      // router-specific reasoning field would leave thinking enabled by default.
      const googleBody = {
        ...body,
        model: freeModel.replace(/^google\//, ""),
        // Current models count thinking inside this allowance. Leave room for
        // the same visible answer while retaining the smaller paid budget.
        max_tokens: Number(body.max_tokens ?? 1200) + 1024,
        reasoning_effort: freeModel.includes("gemini-2.5-flash") ? "none" : "low",
      };
      delete (googleBody as Record<string, unknown>).reasoning;
      const res = await fetch(process.env.GEMINI_API_URL || GOOGLE_URL, {
        method: "POST",
        headers: { Authorization: `Bearer ${process.env.GEMINI_API_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify(googleBody),
        cache: "no-store",
        signal: AbortSignal.timeout(allowPaid ? Math.min(10_000, Math.floor(timeoutMs / 2)) : timeoutMs),
      });
      if (!res.ok) {
        // Status alone helps verify that fallback really is necessary without
        // retaining Google's error body (which can echo request details).
        console.warn("[ai] primary request failed", { status: res.status });
        // Respect Retry-After. A bad/missing permission key should not slow down
        // every question either; it can be fixed without changing the app.
        if ([401, 403, 429].includes(res.status) || res.status >= 500) {
          cooldowns.set(freeModel, Date.now() + retryDelay(res.headers.get("Retry-After")));
        }
        throw new Error(`Primary AI request failed (${res.status})`);
      }
      const result = read(await res.json());
      console.info("[ai] request completed", { provider: "gemini" });
      return result;
    } catch (err) {
      // Never expose upstream bodies, prompts or credentials in logs/errors.
      console.warn("[ai] primary unavailable", { paidFallback: allowPaid, reason: err instanceof Error ? err.name : "Error" });
      lastError = new AiUnavailableError();
    }
  }

  if (!allowPaid) throw lastError;
  for (let attempt = 0; attempt < 2 && Date.now() < deadline; attempt++) {
    try {
      const res = await fetch(process.env.OPENROUTER_URL || ROUTER_URL, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
          "Content-Type": "application/json",
          "HTTP-Referer": "https://docketplanner.me",
          "X-Title": "Docket",
        },
        body: JSON.stringify(body),
        cache: "no-store",
        signal: AbortSignal.timeout(Math.max(1, deadline - Date.now())),
      });
      if (!res.ok) {
        lastError = new Error(`Fallback AI request failed (${res.status})`);
        if (res.status === 429 || res.status >= 500) continue;
        throw lastError;
      }
      const result = read(await res.json());
      console.info("[ai] request completed", { provider: "openrouter" });
      return result;
    } catch (err) {
      // Permanent HTTP errors are not worth another paid attempt.
      if (err === lastError) throw err;
      lastError = new Error("The AI didn't return a usable answer");
    }
  }
  throw lastError;
}
