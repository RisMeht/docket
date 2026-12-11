/*
 * "Plan my night": the one-tap pick for Plan tonight. Takes the student's
 * list already in priority order (late first, then soonest due) and keeps
 * what fits before they want to be done, counting the short breaks between.
 * Pure, so it's tested.
 */
export const DEFAULT_ESTIMATE = 30;
export const MAX_TONIGHT = 8;

export type NightItem = { key: string; estimate: number | null };

export function pickForTonight(items: NightItem[], minutes: number, breakMinutes = 5, max = MAX_TONIGHT): string[] {
  const out: string[] = [];
  let used = 0;
  for (const it of items) {
    if (out.length >= max) break;
    const need = (it.estimate ?? DEFAULT_ESTIMATE) + (out.length ? breakMinutes : 0);
    if (used + need > minutes) continue;
    out.push(it.key);
    used += need;
  }
  // Nothing fits whole: still make a start on the most pressing thing.
  if (!out.length && items.length && minutes > 0) out.push(items[0].key);
  return out;
}
