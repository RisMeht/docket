/*
 * How well a piece of text matches what the student typed in search.
 * Exact and phrase matches win, then how many of the words are covered.
 * Numbers count ("unit 3" is not "unit 4"), common short forms are
 * understood ("hw 3", "chem lab") and a small typo still finds the thing
 * ("calculs"). Shared by the search sheet and /api/search.
 */

const STOP = new Set(["the", "a", "an", "for", "to", "of", "in", "on", "and", "or", "is", "was", "can", "you", "your", "my", "me", "please", "tell", "show", "get", "do", "does", "did", "how", "what", "which", "who", "about", "need", "should", "could", "would", "check", "anything", "any", "find", "open", "where"]);

// What students type → words that show up in Canvas titles.
const SHORT: Record<string, string[]> = {
  hw: ["homework"], ps: ["problem", "pset"], pset: ["problem"], hmwk: ["homework"], hwk: ["homework"], assn: ["assignment"], asgmt: ["assignment"], ws: ["worksheet"], wksht: ["worksheet"],
  ch: ["chapter"], chap: ["chapter"], pg: ["page"], pp: ["pages"], ex: ["exercise", "exam"], q: ["quiz", "question"],
  pres: ["presentation"], proj: ["project"], rd: ["reading"], lab: ["laboratory"], chem: ["chemistry"], bio: ["biology"],
  phys: ["physics"], eng: ["english"], lit: ["literature"], hist: ["history"], gov: ["government"], econ: ["economics"],
  calc: ["calculus"], stats: ["statistics"], alg: ["algebra"], geo: ["geometry", "geography"], cs: ["computer"], comp: ["computer"],
  span: ["spanish"], fr: ["french"], lang: ["language"], pe: ["physical"], apush: ["history"], sci: ["science"], soc: ["social"],
  essay: ["paper", "writing"], test: ["exam", "assessment"], exam: ["test", "assessment", "midterm", "final"], midterm: ["exam"], final: ["exam"],
};

export function normalizeSearch(value: string): string {
  return value.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

/** The words that matter in what the student typed. One-letter words are
 * dropped, but digits are kept: they tell units and chapters apart. */
export function searchTerms(q: string): string[] {
  return [...new Set(normalizeSearch(q).split(" ").filter((t) => (t.length > 1 || /^\d$/.test(t)) && !STOP.has(t)))];
}

// One letter added, dropped, changed or two swapped.
function oneEditAway(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false;
  if (a.length === b.length) {
    const diff: number[] = [];
    for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) diff.push(i);
    if (diff.length === 1) return true;
    return diff.length === 2 && diff[1] === diff[0] + 1 && a[diff[0]] === b[diff[1]] && a[diff[1]] === b[diff[0]];
  }
  const [s, l] = a.length < b.length ? [a, b] : [b, a];
  let i = 0;
  while (i < s.length && s[i] === l[i]) i++;
  return s.slice(i) === l.slice(i + 1);
}

function termFound(term: string, words: string[]): boolean {
  if (/^\d+$/.test(term)) return words.some((w) => w === term || w.replace(/^0+/, "") === term.replace(/^0+/, ""));
  if (words.some((w) => w.startsWith(term) || (term.length >= 4 && w.includes(term)))) return true;
  if ((SHORT[term] ?? []).some((long) => words.some((w) => w.startsWith(long)))) return true;
  // A typo in a longer word: "calculs", "chemsitry", "biolgy".
  return term.length >= 5 && words.some((w) => w.length >= 5 && (oneEditAway(term, w) || oneEditAway(term, w.slice(0, term.length))));
}

export function searchScore(text: string | null | undefined, q: string): number {
  if (!text) return 0;
  const t = normalizeSearch(text);
  const query = normalizeSearch(q);
  if (!query || !t) return 0;
  if (t === query) return 130;
  // Short words have to start a word: "lab" isn't in "syllabus".
  const at = query.length < 4 ? ` ${t}`.indexOf(` ${query}`) : t.indexOf(query);
  if (at >= 0 && (query.length > 1 || /\b\d\b/.test(t))) {
    // "unit 3" inside "unit 30" isn't the same thing.
    const whole = new RegExp(`(^| )${query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}( |$)`).test(t);
    if (whole || !/\d$/.test(query)) return t.startsWith(query) ? 112 : 88;
  }
  const terms = searchTerms(q);
  if (!terms.length) return 0;
  const words = t.split(" ");
  const found = terms.filter((term) => termFound(term, words));
  // A number the student typed has to be there: "unit 3" never shows unit 4.
  if (terms.some((term) => /^\d+$/.test(term) && !found.includes(term))) return 0;
  // Matching only the number ("Lab 3" for "hw 3") isn't a match.
  if (found.every((term) => /^\d+$/.test(term)) && terms.some((term) => !/^\d+$/.test(term))) return 0;
  const coverage = found.length / terms.length;
  if (!found.length || (terms.length > 2 && coverage < 0.5)) return 0;
  return Math.round(coverage * 72 + found.length * 7);
}
