/*
 * The quiet line under an AI answer that says what Docket read:
 *   "Read: Lab handout.pdf, Unit 3 notes, 1 link. Skipped: video, private Google Doc"
 * Client safe and pure (tested).
 */

export type ReadItem = { label: string; kind: "file" | "page" | "link" | "upload" };
export type SkippedItem = { label: string; reason: string };
export type MaterialReport = { read: ReadItem[]; skipped: SkippedItem[] };

const short = (s: string, n = 34) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);

export function materialLine(report: MaterialReport | null | undefined): string {
  if (!report || (!report.read.length && !report.skipped.length)) return "";
  const named = report.read.filter((r) => r.kind !== "link");
  const links = report.read.length - named.length;
  const readParts = named.slice(0, 3).map((r) => short(r.label));
  if (named.length > 3) readParts.push(`${named.length - 3} more`);
  if (links) readParts.push(`${links} ${links === 1 ? "link" : "links"}`);
  // Skips read as their reason ("video"), grouped: "2 videos".
  const reasons = new Map<string, number>();
  for (const s of report.skipped) reasons.set(s.reason, (reasons.get(s.reason) ?? 0) + 1);
  const skipParts = [...reasons].map(([reason, n]) => (n > 1 && /^[a-z ]+$/i.test(reason) && !reason.includes(" ") ? `${n} ${reason}s` : n > 1 ? `${reason} (${n})` : reason));
  return [readParts.length ? `Read: ${readParts.join(", ")}.` : "", skipParts.length ? `Skipped: ${skipParts.join(", ")}` : ""].filter(Boolean).join(" ");
}

/** Two reports as one (an answer that read an assignment and an upload). */
export function mergeReports(...reports: (MaterialReport | null | undefined)[]): MaterialReport {
  const read: ReadItem[] = [];
  const skipped: SkippedItem[] = [];
  const seen = new Set<string>();
  for (const r of reports) {
    for (const x of r?.read ?? []) if (!seen.has(`r:${x.kind}:${x.label}`)) { seen.add(`r:${x.kind}:${x.label}`); read.push(x); }
    for (const x of r?.skipped ?? []) if (!seen.has(`s:${x.label}:${x.reason}`)) { seen.add(`s:${x.label}:${x.reason}`); skipped.push(x); }
  }
  return { read, skipped };
}
