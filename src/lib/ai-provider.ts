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

/** How long to rest a model after a rate limit or server error. Kept short:
 * the free tier's limits are per minute, and resting both models for a
 * minute (or the day a Retry-After could ask for) made every request in
 * that window fail as "busy" without being tried. */
export function retryDelay(value: string | null, paid = false): number {
  const seconds = Number(value);
  const delay = value && Number.isFinite(seconds) ? seconds * 1000 : Date.parse(value ?? "") - Date.now();
  // A paid installation has the router to fall back on, so it can rest Google longer.
  const [cap, fallback] = paid ? [86_400_000, 60_000] : [30_000, 10_000];
  return Number.isFinite(delay) && delay > 0 ? Math.min(delay, cap) : fallback;
}

/** The models to try, in order: the requested one, its alternate, then a
 * steady older model on its own quota. Rested models still get a turn, but
 * last (soonest-rested first), so a request is never refused untried. */
export function candidateOrder(freeModel: string, now = Date.now()): string[] {
  const alternate = freeModel === "google/gemini-3.5-flash-lite" ? "google/gemini-3.6-flash" : "google/gemini-3.5-flash-lite";
  const all = [...new Set([freeModel, alternate, "google/gemini-2.5-flash"])];
  const until = (m: string) => cooldowns.get(m) ?? 0;
  return [...all.filter((m) => until(m) <= now), ...all.filter((m) => until(m) > now).sort((a, b) => until(a) - until(b))];
}
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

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
  // Explicit paid installations retain their existing single-Google attempt.
  // Default installations recover within Google, never through OpenRouter.
  const order = freeModel ? (allowPaid ? [freeModel] : candidateOrder(freeModel)) : [];
  // One more pass after a short pause if every model failed fast.
  const models = allowPaid ? order : [...order, ...order];
  for (let index = 0; process.env.GEMINI_API_KEY && index < models.length; index++) {
    const candidate = models[index];
    if (!allowPaid && index === order.length) {
      if (deadline - Date.now() < 3_000) break;
      await pause(700);
    }
    // With the router behind it, a resting Google model is skipped outright.
    if (allowPaid && (cooldowns.get(candidate) ?? 0) > Date.now()) continue;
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
      // The last model of a pass gets the rest of the time; the others a short slot.
      const needsReserve = allowPaid || index % order.length < order.length - 1;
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
          cooldowns.set(candidate, Date.now() + retryDelay(res.headers.get("Retry-After"), allowPaid));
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
      cooldowns.set(candidate, Date.now() + (allowPaid ? 15_000 : 8_000));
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

/** `extra_content` carries Gemini 3's thought signature for the call. It
 * must go back with the next round unchanged, or Google answers HTTP 400. */
type StreamedToolCall = { id: string; type: "function"; function: { name: string; arguments: string }; extra_content?: unknown };

/**
 * Streaming twin of requestAi for Google: text pieces go to `onDelta` as the
 * model writes them, and the finished round is rebuilt as an ordinary
 * completion so `read` validates it exactly as before. A candidate gets
 * `firstChunkMs` to start answering (not to finish); if it fails after it
 * has started, `onReset` tells the caller to drop what it showed before the
 * alternate tries. Paid installations keep the non-streaming path.
 */
export async function streamAi<T>(
  body: Record<string, unknown>,
  read: (data: unknown) => T,
  timeoutMs: number,
  freeModel: string | undefined,
  onDelta: (text: string) => void,
  onReset: () => void,
  firstChunkMs = 6_500,
): Promise<T> {
  if (!isAiConfigured()) throw new Error("AI is not configured");
  if (isPaidAiFallbackEnabled() || !process.env.GEMINI_API_KEY || !freeModel) return requestAi(body, read, timeoutMs, freeModel);
  const deadline = Date.now() + timeoutMs;
  const order = candidateOrder(freeModel);
  const models = [...order, ...order];
  let effort = String(body.reasoning_effort ?? "minimal");
  for (let index = 0; index < models.length; index++) {
    const candidate = models[index];
    if (index === order.length) {
      if (deadline - Date.now() < 3_000) break;
      await pause(700);
    }
    const remaining = deadline - Date.now();
    if (remaining <= 0) break;
    const googleBody: Record<string, unknown> = {
      ...body,
      model: candidate.replace(/^google\//, ""),
      max_tokens: Number(body.max_tokens ?? 1200) + 1024,
      reasoning_effort: candidate.includes("gemini-2.5-flash") ? "none" : effort,
      stream: true,
      stream_options: { include_usage: true },
    };
    delete googleBody.reasoning;
    delete googleBody.__retriedEffort;
    if (candidate.includes("gemini-3")) for (const key of ["temperature", "top_p", "top_k"]) delete googleBody[key];
    const controller = new AbortController();
    const last = index % order.length === order.length - 1;
    let timer = setTimeout(() => controller.abort(), Math.max(1, last ? remaining : Math.min(firstChunkMs, Math.floor(remaining / 2))));
    let started = false;
    try {
      const res = await fetch(process.env.GEMINI_API_URL || GOOGLE_URL, {
        method: "POST",
        headers: { Authorization: `Bearer ${process.env.GEMINI_API_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify(googleBody),
        cache: "no-store",
        signal: controller.signal,
      });
      if (!res.ok || !res.body) {
        console.warn("[ai] primary request failed", { model: googleBody.model, status: res.status, stream: true });
        if (res.status === 400 && googleBody.reasoning_effort === "minimal") { effort = "low"; index--; continue; }
        if ([401, 403, 429].includes(res.status) || res.status >= 500) cooldowns.set(candidate, Date.now() + retryDelay(res.headers.get("Retry-After")));
        if ([400, 401, 403].includes(res.status)) break;
        continue;
      }
      let content = "";
      let finish: string | undefined;
      let usage: unknown;
      const calls: StreamedToolCall[] = [];
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        if (!started) {
          // Answering has begun: give it the rest of the deadline to finish.
          started = true;
          clearTimeout(timer);
          timer = setTimeout(() => controller.abort(), Math.max(1, deadline - Date.now()));
        }
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const raw of lines) {
          const line = raw.trim();
          if (!line.startsWith("data:")) continue;
          const data = line.slice(5).trim();
          if (!data || data === "[DONE]") continue;
          const chunk = JSON.parse(data) as { choices?: { delta?: { content?: string | null; tool_calls?: { index?: number; id?: string; function?: { name?: string; arguments?: string }; extra_content?: unknown }[] }; finish_reason?: string | null }[]; usage?: unknown };
          if (chunk.usage) usage = chunk.usage;
          const choice = chunk.choices?.[0];
          if (!choice) continue;
          if (choice.finish_reason) finish = choice.finish_reason;
          const piece = choice.delta?.content;
          if (piece) { content += piece; onDelta(piece); }
          for (const part of choice.delta?.tool_calls ?? []) {
            const i = part.index ?? calls.length;
            calls[i] ??= { id: "", type: "function", function: { name: "", arguments: "" } };
            if (part.id) calls[i].id = part.id;
            if (part.function?.name) calls[i].function.name += part.function.name;
            if (part.function?.arguments) calls[i].function.arguments += part.function.arguments;
            if (part.extra_content) calls[i].extra_content = part.extra_content;
          }
        }
      }
      clearTimeout(timer);
      const toolCalls = calls.filter(Boolean).map((c, i) => ({ ...c, id: c.id || `call_${i}` }));
      const result = read({ choices: [{ message: { role: "assistant", content, tool_calls: toolCalls.length ? toolCalls : undefined }, finish_reason: finish }], usage });
      console.info("[ai] request completed", { provider: "gemini", model: googleBody.model, stream: true });
      return result;
    } catch (err) {
      clearTimeout(timer);
      console.warn("[ai] primary unavailable", { model: candidate.replace(/^google\//, ""), stream: true, reason: err instanceof Error ? err.name : "Error" });
      if (started) onReset();
      cooldowns.set(candidate, Date.now() + 8_000);
    }
  }
  throw new AiUnavailableError();
}
