import { isAdminEmail } from "@/lib/admin";
import { hitAll, tooMany } from "@/lib/rate-limit";

/**
 * Caps on AI use so one person (or a script) can't run up the bill:
 * - the assistant: 40 questions a day, 6 a minute;
 * - small helpers (parse a task, summarize, suggest steps): 120 a day,
 *   20 a minute;
 * - the whole site: AI_DAILY_GLOBAL requests a day (default 4000), so a
 *   flood of new accounts can't either.
 * The admin is exempt from the per-person caps, not the site-wide one.
 */
const LIMITS = {
  assistant: { day: 40, minute: 6 },
  small: { day: 120, minute: 20 },
} as const;

export async function aiAllowed(user: { id: string; email: string }, kind: keyof typeof LIMITS): Promise<Response | null> {
  const l = LIMITS[kind];
  const global = Number(process.env.AI_DAILY_GLOBAL ?? 4000);
  const checks: [string, number, number][] = [[`ai-global`, global, 86400]];
  if (!isAdminEmail(user.email)) {
    checks.push([`ai-${kind}-min:${user.id}`, l.minute, 60], [`ai-${kind}-day:${user.id}`, l.day, 86400]);
  }
  const r = await hitAll(checks);
  if (r.ok) return null;
  return tooMany(
    r.retryAfter,
    r.retryAfter > 120
      ? kind === "assistant"
        ? "You've used today's assistant questions. They come back tomorrow."
        : "You've used today's AI helpers. They come back tomorrow."
      : "That's a lot of questions at once. Give it a minute."
  );
}
