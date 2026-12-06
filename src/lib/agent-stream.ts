/** Asks the assistant and streams its reply when the server streams.
 * Instant navigation, greetings and errors still come back as plain JSON,
 * so both shapes resolve to the same final payload. */
/** A message to a teacher the assistant drafted and is waiting on a yes
 * for. The app hands it back with the next question, sealed by the server. */
export type PendingDraft = { kind: "reply" | "comment"; target: string; text: string; draftId: string; goesTo: Record<string, unknown> };
export type AgentPayload = { reply: string; actions?: string[]; clientActions?: unknown[]; suggestions?: unknown[]; pendingDraft?: PendingDraft | null; error?: string };

export async function askAgent(
  body: { messages: { role: "user" | "assistant"; content: string }[]; page: string; pendingDraft?: PendingDraft | null; files?: unknown[]; focusAssignmentId?: string | null },
  handlers: { onStatus?: (text: string) => void; onText?: (text: string) => void; signal?: AbortSignal } = {},
): Promise<AgentPayload> {
  const res = await fetch("/api/ai/agent", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...body, stream: true }),
    signal: handlers.signal,
  });
  const type = res.headers.get("Content-Type") ?? "";
  if (!type.includes("ndjson") || !res.body) {
    const data = (await res.json().catch(() => ({}))) as AgentPayload;
    if (!res.ok) throw new Error(data.error ?? "Couldn't get an answer");
    return data;
  }
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let text = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      if (!line.trim()) continue;
      const event = JSON.parse(line) as { type: string; text?: string; error?: string } & AgentPayload;
      if (event.type === "status" && event.text) handlers.onStatus?.(event.text);
      else if (event.type === "delta" && event.text) { text += event.text; handlers.onText?.(text); }
      else if (event.type === "reset") { text = ""; handlers.onText?.(""); }
      else if (event.type === "error") throw new Error(event.error ?? "Couldn't get an answer");
      else if (event.type === "done") return event;
    }
  }
  throw new Error("The answer was cut off. Try again.");
}
