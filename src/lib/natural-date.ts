import * as chrono from "chrono-node";
import { DateTime } from "luxon";

/**
 * Resolves a natural-language date/time phrase ("next saturday", "tomorrow
 * at 5pm", "in 3 days") into a real UTC ISO timestamp, anchored to the
 * user's timezone. Deliberately NOT something we ask an LLM to compute
 * directly — asking a model to do calendar arithmetic ("what date is next
 * Saturday from this timestamp") is exactly the class of thing it gets
 * wrong (off by a few days, wrong weekday, etc). chrono-node does real,
 * deterministic date math instead; the model's job is only to find which
 * words in a sentence refer to a date, which it's good at.
 *
 * chrono itself is timezone-naive (it reasons in the JS runtime's local
 * time). To anchor it to the user's timezone instead of the server's, we
 * hand it a Date constructed from the user's local wall-clock time (via a
 * string with no offset, which JS parses as runtime-local) and read its
 * result back the same way — the runtime's actual zone cancels out since
 * it's used symmetrically on the way in and out.
 */
export function resolveNaturalDate(dateText: string | null | undefined, nowIso: string, timezone: string): string | null {
  const text = dateText?.trim();
  if (!text) return null;

  const nowLocal = DateTime.fromISO(nowIso, { zone: "utc" }).setZone(timezone);
  const fakeLocalNow = new Date(nowLocal.toFormat("yyyy-MM-dd'T'HH:mm:ss"));

  const results = chrono.parse(text, fakeLocalNow, { forwardDate: true });
  if (results.length === 0) return null;

  const result = results[0];
  const hasTime = result.start.isCertain("hour");
  const d = result.start.date();

  const resolvedLocal = hasTime
    ? DateTime.fromJSDate(d)
    : DateTime.fromJSDate(d).set({ hour: 23, minute: 59, second: 0, millisecond: 0 });

  // resolvedLocal's clock fields are correct for the user's timezone (that's
  // what fakeLocalNow encoded); re-anchor them to that zone for real, rather
  // than the runtime's zone, to get the correct UTC instant.
  const real = DateTime.fromObject(
    {
      year: resolvedLocal.year,
      month: resolvedLocal.month,
      day: resolvedLocal.day,
      hour: resolvedLocal.hour,
      minute: resolvedLocal.minute,
      second: 0,
    },
    { zone: timezone }
  );
  return real.isValid ? real.toUTC().toISO() : null;
}
