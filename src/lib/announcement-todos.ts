import * as chrono from "chrono-node";

/*
 * To-dos hiding in a teacher's announcement: a sentence that asks for
 * something (a quiz, bring, read, finish, due…) and names a day ("Friday",
 * "Nov 30", "tomorrow"). Read relative to when it was posted, so "Friday"
 * means the Friday after the post. Offered as one-tap tasks; nothing is
 * added unless the student taps it.
 */
export type FoundTodo = { title: string; due: Date; key: string };

const ASK = /\b(quiz|test|exam|midterm|final|due|bring|read|reading|finish|complete|submit|turn in|study|review|project|presentation|essay|lab|homework|worksheet|problem set|pset|draft|outline|permission slip|sign|practice|prepare|prep)\b/i;

function plain(html: string): string {
  return html
    .replace(/<(br|\/p|\/li|\/tr|\/h[1-6]|\/div)\b[^>]*>/gi, "\n")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&#39;|&apos;|&rsquo;/g, "'")
    .replace(/&quot;|&ldquo;|&rdquo;/g, '"')
    .replace(/[ \t]+/g, " ");
}

function tidy(sentence: string): string {
  let s = sentence.trim().replace(/^[-•*\d.)\s]+/, "").replace(/\s+/g, " ");
  if (s.length > 90) s = `${s.slice(0, 87).replace(/\s+\S*$/, "")}…`;
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function findTodos(html: string | null | undefined, postedAt: Date, now = new Date(), max = 5): FoundTodo[] {
  if (!html) return [];
  const sentences = plain(html)
    .split(/\n|(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 6 && s.length <= 400);
  const out: FoundTodo[] = [];
  const seen = new Set<string>();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  for (const s of sentences) {
    if (!ASK.test(s)) continue;
    const hit = chrono.parse(s, postedAt, { forwardDate: true })[0];
    if (!hit) continue;
    const d = hit.start.date();
    const due = new Date(d.getFullYear(), d.getMonth(), d.getDate(), hit.start.isCertain("hour") ? d.getHours() : 23, hit.start.isCertain("hour") ? d.getMinutes() : 59);
    if (due < startOfToday) continue;
    // "due Nov 2" written after Nov 2 means the past, not next year.
    if (!hit.start.isCertain("year") && due.getTime() - postedAt.getTime() > 200 * 86_400_000) continue;
    const title = tidy(s);
    const key = `${title.toLowerCase()}|${due.toDateString()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ title, due, key });
    if (out.length >= max) break;
  }
  return out;
}
