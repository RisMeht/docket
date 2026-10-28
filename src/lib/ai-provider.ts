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

/** Retry inference on another Google model when the primary is unavailable.
 * Both attempts share one deadline; tools run only after a valid response.
 * Paid failover remains an explicit deployment opt-in. */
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
  const alternate = freeModel === "google/gemini-3.5-flash-lite"
    ? "google/gemini-3.6-flash" : "google/gemini-3.5-flash-lite";
  // Explicit paid installations retain their existing single-Google attempt.
  // Default installations recover within Google, never through OpenRouter.
  const models = freeModel ? [...new Set(allowPaid ? [freeModel] : [freeModel, alternate])] : [];
  for (let index = 0; process.env.GEMINI_API_KEY && index < models.length; index++) {
    const candidate = models[index];
    if ((cooldowns.get(candidate) ?? 0) > Date.now()) continue;
    const remaining = deadline - Date.now();
    if (remaining <= 0) break;
    try {
      const googleBody = {
        ...body,
        model: candidate.replace(/^google\//, ""),
        max_tokens: Number(body.max_tokens ?? 1200) + 1024,
        // Minimal thinking keeps Gemini 3 Flash quick for tool routing and
        // chat; "low" made every round think before answering.
        reasoning_effort: candidate.includes("gemini-2.5-flash") ? "none" : String(body.reasoning_effort ?? "minimal"),
      };
      delete (googleBody as Record<string, unknown>).reasoning;
      delete (googleBody as Record<string, unknown>).__retriedEffort;
      // Current Google models use their default sampling settings. Newer
      // versions ignore custom temperature and may reject it in the future.
      if (candidate.includes("gemini-3")) {
        for (const key of ["temperature", "top_p", "top_k"]) delete (googleBody as Record<string, unknown>)[key];
      }
      const needsReserve = allowPaid || index < models.length - 1;
      // An overloaded primary used to hold a request for 10s before the fast
      // alternate got a turn; give it 6.5s.
      const attemptTimeout = needsReserve ? Math.min(6_500, Math.floor(remaining / 2)) : remaining;
      const res = await fetch(process.env.GEMINI_API_URL || GOOGLE_URL, {
        method: "POST",
        headers: { Authorization: `Bearer ${process.env.GEMINI_API_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify(googleBody),
        cache: "no-store",
        signal: AbortSignal.timeout(Math.max(1, attemptTimeout)),
      });
      if (!res.ok) {
        // Log only model and status, never upstream bodies or user prompts.
        console.warn("[ai] primary request failed", { model: googleBody.model, status: res.status });
        if ([401, 403, 429].includes(res.status) || res.status >= 500) {
          cooldowns.set(candidate, Date.now() + retryDelay(res.headers.get("Retry-After")));
        }
        // A model that rejects "minimal" thinking gets one retry at "low".
        if (res.status === 400 && googleBody.reasoning_effort === "minimal" && !body.__retriedEffort) {
          (body as Record<string, unknown>).__retriedEffort = true;
          (body as Record<string, unknown>).reasoning_effort = "low";
          index--;
          continue;
        }
        // The same key/payload cannot be repaired by another model.
        if ([400, 401, 403].includes(res.status)) break;
        continue;
      }
      const result = read(await res.json());
      console.info("[ai] request completed", { provider: "gemini", model: googleBody.model });
      return result;
    } catch (err) {
      console.warn("[ai] primary unavailable", { model: candidate.replace(/^google\//, ""), paidFallback: allowPaid, reason: err instanceof Error ? err.name : "Error" });
      // A timeout, network failure or unusable output can recover on the
      // alternate. Briefly skip this candidate for subsequent tool rounds.
      cooldowns.set(candidate, Date.now() + 15_000);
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
