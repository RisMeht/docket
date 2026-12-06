/*
 * Which assignment a student means in chat ("help me study for the lab",
 * "what does the photosynthesis handout say"). The assistant passes the
 * words it picked out; this ranks the student's assignments by name and
 * class, preferring ones due around now. Pure (tested).
 */

export type MatchCandidate = { id: string; name: string; courseName: string; courseCode: string | null; dueAt: Date | null };
export type MatchResult =
  | { kind: "match"; assignment: MatchCandidate }
  | { kind: "choose"; options: MatchCandidate[] }
  | { kind: "none" };

// Words that say nothing about which assignment it is.
const STOP = new Set("a an and the for of to in on at my me i we our is it its this that these those what whats does do did say says said about help study studying prepare review with from by please can could you how explain tell show read assignment assignments homework hw due handout file files material notes doc document class".split(" "));

export const normWords = (s: string) =>
  s.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, " ").trim().split(" ").filter(Boolean);

function scoreOne(q: string[], c: MatchCandidate, now: number): number {
  const name = normWords(c.name);
  const course = [...normWords(c.courseName), ...normWords(c.courseCode ?? "")];
  let score = 0;
  let hits = 0;
  for (const w of q) {
    const isNum = /^\d+$/.test(w);
    if (name.includes(w)) { score += isNum ? 4 : 3; hits++; }
    else if (!isNum && w.length >= 4 && name.some((n) => n.startsWith(w) || (n.length >= 4 && w.startsWith(n)))) { score += 2; hits++; }
    else if (course.includes(w) || (!isNum && w.length >= 4 && course.some((n) => n.startsWith(w)))) { score += 2; hits++; }
  }
  if (!hits) return 0;
  // "lab 4" must not pick Lab 3.
  const qNums = q.filter((w) => /^\d+$/.test(w));
  const nameNums = name.filter((w) => /^\d+$/.test(w));
  if (qNums.length && nameNums.length && !qNums.some((n) => nameNums.includes(n))) score -= 4;
  // The whole phrase in the name is a strong sign.
  const phrase = q.join(" ");
  if (q.length > 1 && ` ${name.join(" ")} `.includes(` ${phrase} `)) score += 3;
  // Of two "Lab" assignments, the one due around now is meant.
  if (c.dueAt) {
    const days = (c.dueAt.getTime() - now) / 86_400_000;
    if (days >= -2 && days <= 14) score += 1.5 - Math.max(0, days) / 14;
    else if (days < -30) score -= 1;
  }
  return score / Math.max(1, q.length);
}

export function matchAssignment(query: string, candidates: MatchCandidate[], now = Date.now()): MatchResult {
  const q = normWords(query).filter((w) => !STOP.has(w));
  if (!q.length || !candidates.length) return { kind: "none" };
  const ranked = candidates
    .map((c) => ({ c, s: scoreOne(q, c, now) }))
    .filter((x) => x.s >= 1.2)
    .sort((a, b) => b.s - a.s);
  if (!ranked.length) return { kind: "none" };
  const [best, second] = ranked;
  // Too close to call: let the student pick rather than guess.
  if (second && best.s - second.s < 0.35) {
    return { kind: "choose", options: ranked.filter((x) => best.s - x.s < 0.6).slice(0, 4).map((x) => x.c) };
  }
  return { kind: "match", assignment: best.c };
}
