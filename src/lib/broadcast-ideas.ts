/*
 * "Ideas for right now" in the admin Broadcasts composer: a few templates
 * worth sending today, each with the reason, worked out from who's in each
 * audience, what was already sent, and the date. At most three, so it
 * stays a nudge rather than a to-do list.
 */

export type IdeaInput = {
  now: Date;
  counts: Record<string, number> | undefined;
  sent: { kind: string; title: string; createdAt: string | Date }[];
  latestVersion: string;
};
export type Idea = { template: string; reason: string };

const DAY = 86_400_000;

export function broadcastIdeas({ now, counts, sent, latestVersion }: IdeaInput): Idea[] {
  const t = now.getTime();
  const since = (days: number) => sent.filter((b) => t - new Date(b.createdAt).getTime() < days * DAY);
  const c = (k: string) => counts?.[k] ?? 0;
  const out: Idea[] = [];
  const n = (x: number, one: string, many: string) => `${x} ${x === 1 ? one : many}`;

  if (!since(30).some((b) => b.kind === "rate" || b.kind === "review")) out.push({ template: "rate", reason: "No rating check-in in the last 30 days." });
  if (c("canvas_stale") > 0) out.push({ template: "fix", reason: `${n(c("canvas_stale"), "student's", "students'")} Canvas sync is broken or stale.` });
  if (!sent.some((b) => b.title.includes(latestVersion))) out.push({ template: "release", reason: `Docket ${latestVersion} hasn't been announced yet.` });

  const m = now.getMonth();
  const d = now.getDate();
  const holidays = (m === 11) || (m === 0 && d <= 4);
  if (holidays && !since(40).some((b) => /holiday/i.test(b.title))) out.push({ template: "holidays", reason: "Holidays on Docket are on, and nobody's been told yet." });
  const finals = (m === 11 && d <= 20) || (m === 4 && d <= 25);
  if (finals && !since(14).some((b) => /final/i.test(b.title))) out.push({ template: "finals", reason: "It's finals season. Study planning helps most now." });
  if (c("dormant14") > 0) out.push({ template: "back", reason: `${n(c("dormant14"), "student hasn't", "students haven't")} opened Docket in two weeks.` });
  if (c("never_used") > 0) out.push({ template: "start", reason: `${n(c("never_used"), "student signed up but never started", "students signed up but never started")}.` });
  if (c("no_canvas") > 0) out.push({ template: "canvas", reason: `${n(c("no_canvas"), "student hasn't", "students haven't")} connected Canvas.` });
  if (now.getDay() === 0 && !since(1).length) out.push({ template: "week", reason: "It's Sunday, a good day to look at the week ahead." });

  return out.slice(0, 3);
}
