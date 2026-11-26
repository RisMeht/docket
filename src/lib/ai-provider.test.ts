import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AgentMessage, ToolCall } from "@/lib/ai";

const GOOGLE = "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions";
const ROUTER = "https://openrouter.ai/api/v1/chat/completions";
const messages: AgentMessage[] = [{ role: "user", content: "What is due tomorrow?" }];
const fetchMock = vi.fn<typeof fetch>();
let ai: typeof import("@/lib/ai");

function answer(content = "Your essay is due tomorrow.") {
  return Response.json({ choices: [{ message: { role: "assistant", content }, finish_reason: "stop" }], usage: { prompt_tokens: 100, completion_tokens: 20 } });
}

function body(index: number) {
  return JSON.parse(fetchMock.mock.calls[index][1]?.body as string);
}

beforeEach(async () => {
  vi.resetModules();
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("GEMINI_API_KEY", "test-free-key");
  vi.stubEnv("OPENROUTER_API_KEY", "test-fallback-key");
  vi.stubEnv("DOCKET_AI_PAID_FALLBACK", "true");
  vi.stubEnv("DOCKET_AI_MODEL", "");
  vi.stubEnv("GEMINI_API_URL", "");
  vi.stubEnv("OPENROUTER_URL", "");
  vi.spyOn(console, "info").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
  ai = await import("@/lib/ai");
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("Google first with explicitly enabled paid fallback", () => {
  it("does not spend router credit when Google answers, with a bounded thinking allowance", async () => {
    fetchMock.mockResolvedValueOnce(answer());
    const reply = await ai.chatWithTools(messages, []);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe(GOOGLE);
    expect(fetchMock.mock.calls[0][1]?.headers).toEqual({ Authorization: "Bearer test-free-key", "Content-Type": "application/json" });
    expect(body(0)).toMatchObject({ model: "gemini-3.8-flash", reasoning_effort: "minimal", max_tokens: 2224, messages });
    expect(body(0)).not.toHaveProperty("reasoning");
    expect(reply.usage).toEqual({ in: 100, out: 20 });
  });

  it.each([401, 403, 429, 500, 503])("falls back on Google HTTP %i", async (status) => {
    fetchMock.mockResolvedValueOnce(new Response("unavailable", { status })).mockResolvedValueOnce(answer());
    await expect(ai.chatWithTools(messages, [])).resolves.toHaveProperty("content", "Your essay is due tomorrow.");
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([GOOGLE, ROUTER]);
    expect(body(1)).toMatchObject({ model: ai.AGENT_MODEL, reasoning: { enabled: false }, messages });
    expect(fetchMock.mock.calls[1][1]?.headers).toMatchObject({ Authorization: "Bearer test-fallback-key" });
  });

  it.each([new TypeError("offline"), new DOMException("timed out", "TimeoutError")])("falls back after a connection failure", async (err) => {
    fetchMock.mockRejectedValueOnce(err).mockResolvedValueOnce(answer());
    await ai.chatWithTools(messages, []);
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([GOOGLE, ROUTER]);
    expect(fetchMock.mock.calls[0][1]?.signal).toBeInstanceOf(AbortSignal);
  });

  it("bounds a real timeout and then uses the fallback", async () => {
    vi.useFakeTimers();
    // AbortSignal.timeout uses native timers; inject an equivalent controllable
    // signal so the test covers abort handling without a ten-second wait.
    vi.spyOn(AbortSignal, "timeout").mockImplementation((ms) => {
      const controller = new AbortController();
      setTimeout(() => controller.abort(new DOMException("timed out", "TimeoutError")), ms);
      return controller.signal;
    });
    fetchMock.mockImplementationOnce((_url, init) => new Promise((_resolve, reject) => {
      init?.signal?.addEventListener("abort", () => reject(init.signal?.reason), { once: true });
    })).mockResolvedValueOnce(answer());
    const pending = ai.chatWithTools(messages, []);
    await vi.advanceTimersByTimeAsync(10_000);
    await expect(pending).resolves.toHaveProperty("content");
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([GOOGLE, ROUTER]);
  });

  it("honors rate-limit cooldown and automatically tries Google again", async () => {
    vi.useFakeTimers();
    fetchMock.mockResolvedValueOnce(new Response("quota", { status: 429, headers: { "Retry-After": "120" } }))
      .mockResolvedValueOnce(answer()).mockResolvedValueOnce(answer()).mockResolvedValueOnce(answer());
    await ai.chatWithTools(messages, []);
    await vi.advanceTimersByTimeAsync(60_000);
    await ai.chatWithTools(messages, []);
    await vi.advanceTimersByTimeAsync(60_001);
    await ai.chatWithTools(messages, []);
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([GOOGLE, ROUTER, ROUTER, GOOGLE]);
  });

  it("honors an HTTP-date Retry-After", async () => {
    vi.useFakeTimers();
    fetchMock.mockResolvedValueOnce(new Response("quota", { status: 429, headers: { "Retry-After": new Date(Date.now() + 120_000).toUTCString() } }))
      .mockResolvedValueOnce(answer()).mockResolvedValueOnce(answer());
    await ai.chatWithTools(messages, []);
    await vi.advanceTimersByTimeAsync(60_000);
    await ai.chatWithTools(messages, []);
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([GOOGLE, ROUTER, ROUTER]);
  });

  it("does not let an exhausted assistant model block free smaller jobs", async () => {
    fetchMock.mockResolvedValueOnce(new Response("quota", { status: 429 }))
      .mockResolvedValueOnce(answer()).mockResolvedValueOnce(answer("Read the instructions."));
    await ai.chatWithTools(messages, []);
    await ai.summarizeDescription("<p>Read the instructions</p>", "Essay");
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([GOOGLE, ROUTER, GOOGLE]);
    expect(body(2).model).toBe("gemini-3.5-flash-lite");
  });

  it.each(["", "  "])("falls back on a blank Google reply", async (blank) => {
    fetchMock.mockResolvedValueOnce(answer(blank)).mockResolvedValueOnce(answer());
    await ai.chatWithTools(messages, []);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("falls back on malformed HTTP JSON", async () => {
    fetchMock.mockResolvedValueOnce(new Response("not JSON")).mockResolvedValueOnce(answer());
    await ai.chatWithTools(messages, []);
    expect(fetchMock.mock.calls[1][0]).toBe(ROUTER);
  });

  it("preserves a tool call and its results when the next round switches providers", async () => {
    const toolCall: ToolCall = { id: "call_1", type: "function", function: { name: "create_task", arguments: '{"title":"Essay"}' } };
    fetchMock.mockResolvedValueOnce(Response.json({ choices: [{ message: { content: null, tool_calls: [toolCall] }, finish_reason: "tool_calls" }] }))
      .mockResolvedValueOnce(new Response("quota", { status: 429 })).mockResolvedValueOnce(answer("Created Essay."));
    const first = await ai.chatWithTools(messages, []);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(first.tool_calls).toEqual([toolCall]);
    const history: AgentMessage[] = [...messages, first, { role: "tool", tool_call_id: "call_1", content: '{"created":true}' }];
    await ai.chatWithTools(history, []);
    expect(body(2).messages).toEqual(JSON.parse(JSON.stringify(history)));
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("rejects malformed tool calls before they could be executed", async () => {
    fetchMock.mockResolvedValueOnce(Response.json({ choices: [{ message: { tool_calls: [{ function: { name: "create_task" } }] } }] }))
      .mockResolvedValueOnce(answer());
    await expect(ai.chatWithTools(messages, [])).resolves.toHaveProperty("content");
    expect(fetchMock.mock.calls[1][0]).toBe(ROUTER);
  });

  it("accepts normal text replies that explicitly contain null tool calls", async () => {
    fetchMock.mockResolvedValueOnce(Response.json({ choices: [{ message: { content: "Due tomorrow.", tool_calls: null } }] }));
    await expect(ai.chatWithTools(messages, [])).resolves.toHaveProperty("content", "Due tomorrow.");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("uses free task parsing and resolves dates locally", async () => {
    fetchMock.mockResolvedValueOnce(answer(JSON.stringify({ title: "Essay", dateText: "tomorrow at 5pm", priority: "high" })));
    const result = await ai.parseTaskText("essay tomorrow at 5pm urgent", "2026-10-26T12:00:00-07:00", "America/Los_Angeles");
    expect(result).toEqual({ title: "Essay", dueAt: "2026-10-28T00:00:00.000Z", priority: "high" });
    expect(body(0).model).toBe("gemini-3.5-flash-lite");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it.each(["not JSON", "{}", '{"title":null}'])("falls back on unusable task JSON: %s", async (invalid) => {
    fetchMock.mockResolvedValueOnce(answer(invalid)).mockResolvedValueOnce(answer('{"title":"Essay","dateText":null,"priority":null}'));
    await expect(ai.parseTaskText("essay", "2026-10-26T12:00:00Z", "UTC")).resolves.toEqual({ title: "Essay", dueAt: null, priority: null });
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([GOOGLE, ROUTER]);
  });

  it("keeps task steps on the free smaller model", async () => {
    fetchMock.mockResolvedValueOnce(answer("Read the prompt | 5\nDraft the outline | 10\nWrite the essay | 25"));
    await expect(ai.suggestTaskSteps({ title: "Essay" })).resolves.toHaveLength(3);
    expect(body(0).model).toBe("gemini-3.5-flash-lite");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("works with only a Google key", async () => {
    vi.stubEnv("OPENROUTER_API_KEY", "");
    expect(ai.isAiConfigured()).toBe(true);
    fetchMock.mockResolvedValueOnce(answer());
    await ai.chatWithTools(messages, []);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("does not attempt paid calls without a router key", async () => {
    vi.stubEnv("OPENROUTER_API_KEY", "");
    fetchMock.mockImplementation(() => Promise.resolve(new Response("quota", { status: 429 })));
    await expect(ai.chatWithTools(messages, [])).rejects.toThrow("temporarily busy");
    expect(fetchMock.mock.calls.every(([url]) => url === GOOGLE)).toBe(true);
    // Three Google models, then one more round after a short pause.
    expect(fetchMock).toHaveBeenCalledTimes(6);
  });

  it("preserves existing router-only installations", async () => {
    vi.stubEnv("GEMINI_API_KEY", "");
    fetchMock.mockResolvedValueOnce(answer());
    await ai.chatWithTools(messages, []);
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([ROUTER]);
  });

  it("makes no request without keys", async () => {
    vi.stubEnv("GEMINI_API_KEY", "");
    vi.stubEnv("OPENROUTER_API_KEY", "");
    expect(ai.isAiConfigured()).toBe(false);
    await expect(ai.chatWithTools(messages, [])).rejects.toThrow("not configured");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("routes an explicitly requested recovery model straight to OpenRouter", async () => {
    fetchMock.mockResolvedValueOnce(answer());
    await ai.chatWithTools(messages, [], { model: "openai/gpt-4.1-mini" });
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([ROUTER]);
    expect(body(0).model).toBe("openai/gpt-4.1-mini");
  });

  it("tries free Google before a configured non-Google paid override", async () => {
    vi.stubEnv("DOCKET_AI_MODEL", "openai/gpt-4.1-mini");
    fetchMock.mockResolvedValueOnce(new Response("quota", { status: 429 })).mockResolvedValueOnce(answer());
    await ai.chatWithTools(messages, []);
    expect(body(0).model).toBe("gemini-3.8-flash");
    expect(body(1).model).toBe("openai/gpt-4.1-mini");
  });

  it("bounds paid retries when both services are unavailable", async () => {
    fetchMock.mockResolvedValueOnce(new Response("quota", { status: 429 }))
      .mockResolvedValue(new Response("unavailable", { status: 503 }));
    await expect(ai.chatWithTools(messages, [])).rejects.toThrow("Fallback AI request failed (503)");
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([GOOGLE, ROUTER, ROUTER]);
  });

  it("does not retry a permanent paid error or leak upstream contents", async () => {
    fetchMock.mockResolvedValueOnce(new Response("quota", { status: 429 }))
      .mockResolvedValueOnce(new Response("private upstream response", { status: 402 }));
    await expect(ai.chatWithTools(messages, [])).rejects.toThrow("Fallback AI request failed (402)");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});


describe("Google only by default", () => {
  beforeEach(() => vi.stubEnv("DOCKET_AI_PAID_FALLBACK", ""));

  it.each(["", "false", "1", "TRUE"])("does not treat %j as permission to spend router credit", async (value) => {
    vi.stubEnv("DOCKET_AI_PAID_FALLBACK", value);
    expect(ai.isPaidAiFallbackEnabled()).toBe(false);
    fetchMock.mockImplementation(() => Promise.resolve(new Response("busy", { status: 503 })));
    await expect(ai.chatWithTools(messages, [])).rejects.toMatchObject({ name: "AiUnavailableError" });
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual(Array(6).fill(GOOGLE));
  });

  it.each([400, 401, 403, 404, 429, 500, 503])("never bills the router after Google HTTP %i", async (status) => {
    fetchMock.mockImplementation(() => Promise.resolve(new Response("unavailable", { status })));
    await expect(ai.chatWithTools(messages, [])).rejects.toThrow("temporarily busy");
    // 400 gets one retry at "low" thinking; 401/403 stop immediately; anything
    // else tries all three Google models twice.
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([401, 403].includes(status) ? [GOOGLE] : status === 400 ? [GOOGLE, GOOGLE] : Array(6).fill(GOOGLE));
  });

  it("retries a rejected minimal thinking level once at low, without internal flags", async () => {
    fetchMock.mockImplementationOnce(() => Promise.resolve(new Response("bad effort", { status: 400 })));
    fetchMock.mockImplementationOnce(() => Promise.resolve(Response.json({ choices: [{ message: { role: "assistant", content: "ok" }, finish_reason: "stop" }] })));
    await ai.chatWithTools(messages, []);
    const sent = fetchMock.mock.calls.map(([, init]) => JSON.parse(String((init as RequestInit).body)));
    expect(sent.map(b => b.reasoning_effort)).toEqual(["minimal", "low"]);
    expect(sent.every(b => !("__retriedEffort" in b))).toBe(true);
  });

  it.each([new TypeError("offline"), new DOMException("timed out", "TimeoutError")])("does not spend on network failures", async err => {
    fetchMock.mockRejectedValue(err);
    await expect(ai.chatWithTools(messages, [])).rejects.toThrow("temporarily busy");
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual(Array(6).fill(GOOGLE));
  });

  it("does not spend after unusable Google responses", async () => {
    fetchMock.mockImplementation(() => Promise.resolve(Response.json({ choices: [] })));
    await expect(ai.chatWithTools(messages, [])).rejects.toThrow("temporarily busy");
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual(Array(6).fill(GOOGLE));
  });

  it("does not bypass the gate with an explicitly requested paid recovery model", async () => {
    await expect(ai.chatWithTools(messages, [], { model: "openai/gpt-4.1-mini" })).rejects.toThrow("temporarily busy");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("does not count an old router key as a configured Google installation", async () => {
    vi.stubEnv("GEMINI_API_KEY", "");
    expect(ai.isAiConfigured()).toBe(false);
    await expect(ai.chatWithTools(messages, [])).rejects.toThrow("not configured");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("recovers from overload with another Google model and returns the real answer", async () => {
    fetchMock.mockResolvedValueOnce(new Response("busy", { status: 503 })).mockResolvedValueOnce(answer("Start with your essay."));
    await expect(ai.chatWithTools(messages, [])).resolves.toHaveProperty("content", "Start with your essay.");
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([GOOGLE, GOOGLE]);
    expect([body(0).model, body(1).model]).toEqual(["gemini-3.8-flash", "gemini-3.5-flash-lite"]);
    expect(body(1).messages).toEqual(messages);
    expect(body(1)).not.toHaveProperty("temperature");
  });

  it("keeps using the available model during the overloaded model’s cooldown", async () => {
    const call: ToolCall = { id: "read_1", type: "function", function: { name: "search", arguments: '{"query":"tomorrow"}' } };
    fetchMock.mockResolvedValueOnce(new Response("busy", { status: 503 }))
      .mockResolvedValueOnce(Response.json({ choices: [{ message: { content: null, tool_calls: [call] } }] }))
      .mockResolvedValueOnce(answer());
    const first = await ai.chatWithTools(messages, []);
    expect(first.tool_calls).toEqual([call]);
    const history: AgentMessage[] = [...messages, first, { role: "tool", tool_call_id: call.id, content: '{"assignments":[]}' }];
    await ai.chatWithTools(history, []);
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([GOOGLE, GOOGLE, GOOGLE]);
    expect(body(2).model).toBe("gemini-3.5-flash-lite");
    expect(body(2).messages).toEqual(JSON.parse(JSON.stringify(history)));
  });

  it("recovers from a malformed tool call before returning any action", async () => {
    fetchMock.mockResolvedValueOnce(Response.json({ choices: [{ message: { tool_calls: [{ function: { name: "create_task" } }] } }] }))
      .mockResolvedValueOnce(answer("Please give the task a title."));
    const result = await ai.chatWithTools(messages, []);
    expect(result.tool_calls).toBeUndefined();
    expect(result.content).toBe("Please give the task a title.");
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([GOOGLE, GOOGLE]);
  });

  it("recovers smaller jobs on another Google model with the same JSON contract", async () => {
    fetchMock.mockResolvedValueOnce(new Response("busy", { status: 503 }))
      .mockResolvedValueOnce(answer('{"title":"Essay","dateText":null,"priority":null}'));
    await expect(ai.parseTaskText("Essay", "2026-10-26T12:00:00Z", "UTC")).resolves.toEqual({ title: "Essay", dueAt: null, priority: null });
    expect([body(0).model, body(1).model]).toEqual(["gemini-3.5-flash-lite", "gemini-3.6-flash"]);
    expect(body(1).response_format).toEqual({ type: "json_object" });
  });

  it("reserves time for Google recovery within the original total deadline", async () => {
    vi.useFakeTimers();
    const timeout = vi.spyOn(AbortSignal, "timeout").mockImplementation((ms) => {
      const controller = new AbortController();
      setTimeout(() => controller.abort(new DOMException("timed out", "TimeoutError")), ms);
      return controller.signal;
    });
    fetchMock.mockImplementationOnce((_url, init) => new Promise((_resolve, reject) => {
      init?.signal?.addEventListener("abort", () => reject(init.signal?.reason), { once: true });
    })).mockResolvedValueOnce(answer());
    const pending = ai.chatWithTools(messages, []);
    await vi.advanceTimersByTimeAsync(10_000);
    await expect(pending).resolves.toHaveProperty("content");
    // Each model but the last gets a short slot so the next one still has time.
    expect(timeout.mock.calls.map(([ms]) => ms)).toEqual([6_500, 6_500]);
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([GOOGLE, GOOGLE]);
  });

  it("does not start another request once the total deadline is exhausted", async () => {
    vi.useFakeTimers();
    fetchMock.mockImplementationOnce(async () => {
      vi.setSystemTime(Date.now() + 30_001);
      return new Response("busy", { status: 503 });
    });
    await expect(ai.chatWithTools(messages, [])).rejects.toThrow("temporarily busy");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("never spends during rate limits, keeps trying Google, and recovers", async () => {
    vi.useFakeTimers();
    fetchMock.mockImplementation(() => Promise.resolve(new Response("quota", { status: 429, headers: { "Retry-After": "60" } })));
    const first = ai.chatWithTools(messages, []);
    const caught = expect(first).rejects.toThrow("temporarily busy");
    await vi.advanceTimersByTimeAsync(1_000);
    await caught;
    // A rate-limited model is rested briefly, never refused untried.
    expect(fetchMock.mock.calls.every(([url]) => url === GOOGLE)).toBe(true);
    await vi.advanceTimersByTimeAsync(30_001);
    fetchMock.mockResolvedValueOnce(answer());
    await expect(ai.chatWithTools(messages, [])).resolves.toHaveProperty("content");
    expect(fetchMock.mock.calls.every(([url]) => url === GOOGLE)).toBe(true);
  });

});

function sse(chunks: unknown[], opts: { failAfter?: number } = {}) {
  const enc = new TextEncoder();
  let i = 0;
  return new Response(new ReadableStream({
    pull(controller) {
      if (opts.failAfter !== undefined && i === opts.failAfter) { controller.error(new TypeError("connection reset")); return; }
      if (i < chunks.length) controller.enqueue(enc.encode(`data: ${JSON.stringify(chunks[i++])}\n\n`));
      else { controller.enqueue(enc.encode("data: [DONE]\n\n")); controller.close(); }
    },
  }), { status: 200, headers: { "Content-Type": "text/event-stream" } });
}

describe("streaming replies (Google only)", () => {
  beforeEach(async () => {
    vi.stubEnv("DOCKET_AI_PAID_FALLBACK", "");
    vi.resetModules();
    ai = await import("@/lib/ai");
  });

  it("passes text pieces through as they arrive and returns the whole reply", async () => {
    fetchMock.mockResolvedValueOnce(sse([
      { choices: [{ delta: { content: "Your essay " } }] },
      { choices: [{ delta: { content: "is due tomorrow." }, finish_reason: "stop" }] },
      { choices: [], usage: { prompt_tokens: 50, completion_tokens: 8 } },
    ]));
    const pieces: string[] = [];
    const reply = await ai.chatWithTools(messages, [], { onDelta: t => pieces.push(t) });
    expect(pieces).toEqual(["Your essay ", "is due tomorrow."]);
    expect(reply).toMatchObject({ content: "Your essay is due tomorrow.", finish: "stop", usage: { in: 50, out: 8 } });
    expect(body(0)).toMatchObject({ stream: true, reasoning_effort: "minimal" });
  });

  it("rebuilds tool calls split across chunks", async () => {
    fetchMock.mockResolvedValueOnce(sse([
      { choices: [{ delta: { tool_calls: [{ index: 0, id: "call_a", function: { name: "list_", arguments: "{\"due" } }] } }] },
      { choices: [{ delta: { tool_calls: [{ index: 0, function: { name: "assignments", arguments: "Text\":\"tomorrow\"}" } }] }, finish_reason: "tool_calls" }] },
    ]));
    const reply = await ai.chatWithTools(messages, [], { onDelta: () => {} });
    expect(reply.tool_calls).toEqual([{ id: "call_a", type: "function", function: { name: "list_assignments", arguments: "{\"dueText\":\"tomorrow\"}" } }]);
  });

  it("resets shown text when a stream breaks, then answers on the alternate", async () => {
    fetchMock.mockResolvedValueOnce(sse([{ choices: [{ delta: { content: "Half an ans" } }] }], { failAfter: 1 }));
    fetchMock.mockResolvedValueOnce(sse([{ choices: [{ delta: { content: "A full answer." }, finish_reason: "stop" }] }]));
    const events: string[] = [];
    const reply = await ai.chatWithTools(messages, [], { onDelta: t => events.push(`+${t}`), onReset: () => events.push("reset") });
    expect(events).toEqual(["+Half an ans", "reset", "+A full answer."]);
    expect(reply.content).toBe("A full answer.");
    expect(body(1).model).toBe("gemini-3.5-flash-lite");
  });

  it("only limits the time to start answering, not to finish", async () => {
    vi.useFakeTimers();
    fetchMock.mockImplementationOnce(() => Promise.resolve(new Response(new ReadableStream({
      async start(controller) {
        const enc = new TextEncoder();
        controller.enqueue(enc.encode(`data: ${JSON.stringify({ choices: [{ delta: { content: "Slow " } }] })}\n\n`));
        await new Promise(r => setTimeout(r, 9_000)); // longer than the 6.5s start budget
        controller.enqueue(enc.encode(`data: ${JSON.stringify({ choices: [{ delta: { content: "but finished." }, finish_reason: "stop" }] })}\n\ndata: [DONE]\n\n`));
        controller.close();
      },
    }), { status: 200 })));
    const pending = ai.chatWithTools(messages, [], { onDelta: () => {} });
    await vi.advanceTimersByTimeAsync(9_500);
    await expect(pending).resolves.toMatchObject({ content: "Slow but finished." });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe("assistant tiers", () => {
  it("answers everyday asks on Flash-Lite and study asks on Flash with some thinking", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-key");
    const bodies: Record<string, unknown>[] = [];
    vi.stubGlobal("fetch", vi.fn(async (_url: string, init: RequestInit) => {
      bodies.push(JSON.parse(String(init.body)));
      return new Response(JSON.stringify({ choices: [{ message: { content: "Ok." }, finish_reason: "stop" }] }), { status: 200 });
    }));
    const ai = await import("@/lib/ai");
    await ai.chatWithTools([{ role: "user", content: "what's due?" }], [], { tier: "fast" });
    await ai.chatWithTools([{ role: "user", content: "make a study plan" }], [], { tier: "deep" });
    expect(bodies[0]).toMatchObject({ model: "gemini-3.5-flash-lite", reasoning_effort: "minimal" });
    expect(bodies[1]).toMatchObject({ model: "gemini-3.8-flash", reasoning_effort: "low" });
  });
});

describe("Gemini 3 thought signatures", () => {
  it("keeps a streamed tool call's extra_content so the next round is accepted", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-key");
    vi.stubEnv("DOCKET_AI_PAID_FALLBACK", "");
    const sse = [
      { choices: [{ delta: { tool_calls: [{ index: 0, id: "c1", function: { name: "list_assignments", arguments: "{}" }, extra_content: { google: { thought_signature: "sig123" } } }] }, finish_reason: "tool_calls" }] },
    ].map((o) => `data: ${JSON.stringify(o)}\n\n`).join("") + "data: [DONE]\n\n";
    vi.stubGlobal("fetch", vi.fn(async () => new Response(sse, { status: 200, headers: { "Content-Type": "text/event-stream" } })));
    const ai = await import("@/lib/ai");
    const reply = await ai.chatWithTools([{ role: "user", content: "what's due?" }], [], { tier: "fast", onDelta: () => {} });
    expect(reply.tool_calls?.[0]).toMatchObject({ id: "c1", extra_content: { google: { thought_signature: "sig123" } } });
  });
});
