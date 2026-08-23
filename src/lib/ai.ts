const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";
const DEFAULT_MODEL = "openai/gpt-4o-mini";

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

  const model = process.env.OPENROUTER_MODEL || DEFAULT_MODEL;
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
            `The current date/time is ${nowIso} in the ${timezone} timezone. Resolve relative dates ("tomorrow", "next friday", "in 3 days") against that.`,
            "Respond with ONLY a JSON object with exactly these keys:",
            '- "title": string — the task itself, with date/time/priority phrases removed, cleaned up, capitalized naturally. Never empty.',
            '- "dueAt": string | null — an ISO 8601 UTC timestamp if a date/time was mentioned or implied, else null. If only a date is given with no time, use 23:59 local time that day.',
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
  const dueAt = typeof obj.dueAt === "string" && !Number.isNaN(Date.parse(obj.dueAt)) ? obj.dueAt : null;
  const priority = obj.priority === "low" || obj.priority === "medium" || obj.priority === "high" ? obj.priority : null;

  return { title, dueAt, priority };
}
