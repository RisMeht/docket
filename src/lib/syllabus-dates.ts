import * as chrono from "chrono-node";

export type SyllabusDate = { at: Date; label: string; key: string };

function plain(html: string): string {
  return html
    .replace(/<(br|\/p|\/li|\/tr|\/h[1-6]|\/div)\b[^>]*>/gi, "\n")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/[ \t]+/g, " ");
}

/** Dates a syllabus names outright (a month and a day), each with the line it
 * came from, soonest first. Only dates from today forward, and a sensible
 * year when the syllabus leaves it out. */
export function extractSyllabusDates(html: string, now = new Date(), max = 40): SyllabusDate[] {
  const text = plain(html);
  const lines = text.split("\n");
  const out: SyllabusDate[] = [];
  const seen = new Set<string>();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  for (const raw of lines) {
    const line = raw.trim();
    if (line.length < 4) continue;
    const results = chrono.parse(line, now);
    for (const r of results) {
      if (!r.start.isCertain("month") || !r.start.isCertain("day")) continue;
      const d = r.start.date();
      let at = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59);
      // No year written: a date that already passed may mean next year
      // (a January date read in November), but only when that's soon.
      if (!r.start.isCertain("year") && at < startOfToday) {
        const next = new Date(at.getFullYear() + 1, at.getMonth(), at.getDate(), 23, 59);
        if (next.getTime() - now.getTime() <= 240 * 86400_000) at = next;
      }
      if (at < startOfToday) continue;
      if (at.getTime() - now.getTime() > 400 * 86400_000) continue;
      const label = line.replace(r.text, "").replace(/^[\s:;,\-–—|•·]+|[\s:;,\-–—|•·]+$/g, "").replace(/\s+/g, " ").slice(0, 90) || "Syllabus date";
      const key = `${at.toDateString()}|${label.toLowerCase()}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ at, label, key });
    }
  }
  return out.sort((a, b) => a.at.getTime() - b.at.getTime()).slice(0, max);
}
