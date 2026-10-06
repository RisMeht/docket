import { resolveNaturalDate } from "@/lib/natural-date";

const OPENROUTER_URL = process.env.OPENROUTER_URL || "https://openrouter.ai/api/v1/chat/completions";
// Cheaper than gpt-4o-mini on OpenRouter ($0.10/$0.40 vs $0.15/$0.60 per
// million tokens) and noticeably better at picking and calling tools.
// DOCKET_AI_MODEL overrides it. The older OPENROUTER_MODEL variable is
// deliberately ignored so a stale value in Vercel can't pin the old model.
const DEFAULT_MODEL = "google/gemini-2.5-flash-lite";

export function isAiConfigured(): boolean {
  return Boolean(process.env.OPENROUTER_API_KEY);
}

export interface ParsedTask {
  title: string;
  dueAt: string | null; // ISO 8601 or null
  priority: "low" | "medium" | "high" | null;
}

/**
 * Parses a natural-language task description ("essay due friday at 5pm,
 * high priority") into structured fields using OpenRouter. Never throws for
 * "AI unavailable" reasons — callers should treat a thrown error as "fall
 * back to using the raw text as the title", not as a hard failure.
 */
export async function parseTaskText(text: string, nowIso: string, timezone: string): Promise<ParsedTask> {
  if (!isAiConfigured()) {
    throw new Error("AI parsing is not configured");
  }

  const model = process.env.DOCKET_AI_MODEL || DEFAULT_MODEL;
  const res = await fetch(OPENROUTER_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
      "Content-Type": "application/json",
      "HTTP-Referer": "https://docket.app",
      "X-Title": "Docket",
    },
    body: JSON.stringify({
      model,
      response_format: { type: "json_object" },
      temperature: 0.1,
      messages: [
        {
          role: "system",
          content: [
            "You extract structured task data from a short piece of natural-language text a student typed into a quick-add box.",
            `The current date/time is ${nowIso} in the ${timezone} timezone.`,
            "Respond with ONLY a JSON object with exactly these keys:",
            '- "title": string — the task itself, with date/time/priority phrases removed, cleaned up, capitalized naturally. Never empty.',
            '- "dateText": string | null — the date/time phrase VERBATIM as the student wrote it (e.g. "next saturday", "tomorrow at 5pm", "in 3 days"), unchanged and uninterpreted — do not compute or resolve it into a date yourself, just extract the phrase. null if no date/time was mentioned.',
            '- "priority": "low" | "medium" | "high" | null — only if explicitly implied (e.g. "urgent", "important", "low priority"), else null.',
            "No prose, no markdown, just the JSON object.",
          ].join("\n"),
        },
        { role: "user", content: text },
      ],
    }),
    signal: AbortSignal.timeout(12_000),
  });

  if (!res.ok) {
    throw new Error(`OpenRouter request failed (${res.status})`);
  }

  const data = await res.json();
  const content: string | undefined = data?.choices?.[0]?.message?.content;
  if (!content) throw new Error("OpenRouter returned no content");

  let parsed: unknown;
  try {
    parsed = JSON.parse(content);
  } catch {
    throw new Error("OpenRouter returned invalid JSON");
  }

  if (typeof parsed !== "object" || parsed === null || !("title" in parsed)) {
    throw new Error("OpenRouter response missing required fields");
  }
  const obj = parsed as Record<string, unknown>;
  const title = typeof obj.title === "string" && obj.title.trim() ? obj.title.trim() : text.trim();
  const dateText = typeof obj.dateText === "string" ? obj.dateText : null;
  const dueAt = resolveNaturalDate(dateText, nowIso, timezone);
  const priority = obj.priority === "low" || obj.priority === "medium" || obj.priority === "high" ? obj.priority : null;

  return { title, dueAt, priority };
}

export interface ToolCall {
  id: string;
  type: "function";
  function: { name: string; arguments: string };
}

export interface AgentMessage {
  role: "system" | "user" | "assistant" | "tool";
  content: string;
  tool_calls?: ToolCall[];
  tool_call_id?: string;
}

export interface ToolDef {
  type: "function";
  function: { name: string; description: string; parameters: Record<string, unknown> };
}

/** One turn of a tool-calling conversation — returns the raw assistant message, which may carry tool_calls instead of (or alongside) content. */
export async function chatWithTools(messages: AgentMessage[], tools: ToolDef[]): Promise<AgentMessage> {
  if (!isAiConfigured()) throw new Error("AI is not configured");
  const model = process.env.DOCKET_AI_MODEL || DEFAULT_MODEL;

  const res = await fetch(OPENROUTER_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
      "Content-Type": "application/json",
      "HTTP-Referer": "https://docket.app",
      "X-Title": "Docket",
    },
    body: JSON.stringify({
      model,
      temperature: 0.2,
      max_tokens: 800,
      messages,
      tools,
      tool_choice: "auto",
    }),
    signal: AbortSignal.timeout(25_000),
  });

  if (!res.ok) throw new Error(`OpenRouter request failed (${res.status})`);
  const data = await res.json();
  const message = data?.choices?.[0]?.message;
  if (!message) throw new Error("OpenRouter returned no message");
  return { role: "assistant", content: message.content ?? "", tool_calls: message.tool_calls };
}

async function chat(systemPrompt: string, userPrompt: string, maxTokens = 300): Promise<string> {
  if (!isAiConfigured()) throw new Error("AI is not configured");
  const model = process.env.DOCKET_AI_MODEL || DEFAULT_MODEL;

  const res = await fetch(OPENROUTER_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
      "Content-Type": "application/json",
      "HTTP-Referer": "https://docket.app",
      "X-Title": "Docket",
    },
    body: JSON.stringify({
      model,
      temperature: 0.4,
      max_tokens: maxTokens,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
    }),
    signal: AbortSignal.timeout(20_000),
  });

  if (!res.ok) throw new Error(`OpenRouter request failed (${res.status})`);
  const data = await res.json();
  const content: string | undefined = data?.choices?.[0]?.message?.content;
  if (!content) throw new Error("OpenRouter returned no content");
  return content.trim();
}

/** A plain-language TL;DR of a (possibly long, HTML-formatted) assignment description. */
export async function summarizeDescription(html: string, assignmentName: string): Promise<string> {
  const system = [
    "You summarize a course assignment's instructions for a student in 2-4 short sentences of plain text, no markdown.",
    "Cover: what they actually need to submit, and any concrete requirements (length, format, deadline details) mentioned. Skip fluff and boilerplate. If it's already short, just clean it up rather than padding it.",
  ].join("\n");
  const user = `Assignment: ${assignmentName}\n\nInstructions (HTML):\n${html.slice(0, 6000)}`;
  return chat(system, user, 200);
}
