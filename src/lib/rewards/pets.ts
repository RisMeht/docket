/*
 * Companions grow with the XP you earn after adopting them, and their mood
 * follows your streak. Pure, so the Summary, Collection and League all agree.
 */

export type Stage = "egg" | "baby" | "kid" | "grown";
export type Mood = "happy" | "sleepy" | "sad";

export const STAGES: { stage: Stage; at: number; name: string }[] = [
  { stage: "egg", at: 0, name: "Egg" },
  { stage: "baby", at: 100, name: "Hatchling" },
  { stage: "kid", at: 600, name: "Growing" },
  { stage: "grown", at: 1800, name: "Grown" },
];

export function stageFor(xpSince: number): { stage: Stage; name: string; next: { at: number; name: string } | null; into: number } {
  let i = 0;
  while (i + 1 < STAGES.length && xpSince >= STAGES[i + 1].at) i++;
  const cur = STAGES[i];
  const next = STAGES[i + 1] ?? null;
  return { stage: cur.stage, name: cur.name, next: next ? { at: next.at, name: next.name } : null, into: next ? (xpSince - cur.at) / (next.at - cur.at) : 1 };
}

export function moodFor(streak: number, atRisk: boolean): Mood {
  if (streak === 0) return "sad";
  return atRisk ? "sleepy" : "happy";
}

export const MOOD_LINE: Record<Mood, string> = {
  happy: "Happy. Your streak is going.",
  sleepy: "Sleepy. Finish one thing today to wake them up.",
  sad: "Missing you. Finish something to cheer them up.",
};
