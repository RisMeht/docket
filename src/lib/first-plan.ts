/*
 * The first plan Docket writes at the end of onboarding, from the
 * student's real assignments and their two answers (when they study, what
 * they want this semester). Pure, so the plan is the same with or without
 * AI: the AI only rewords it (see /api/onboarding/first-plan).
 */
import { DateTime } from "luxon";

export const STUDY_TIMES = [
  { id: "afternoon", label: "After school" },
  { id: "evening", label: "Evenings" },
  { id: "late", label: "Late at night" },
  { id: "morning", label: "Mornings" },
] as const;
export const GOALS = [
  { id: "on-time", label: "Never miss a due date" },
  { id: "grades", label: "Better grades" },
  { id: "calm", label: "Less stress" },
  { id: "ahead", label: "Get ahead" },
] as const;
export type StudyTime = (typeof STUDY_TIMES)[number]["id"];
export type Goal = (typeof GOALS)[number]["id"];

export interface PlanInput {
  id: string;
  title: string;
  course: string | null;
  /** Due time (ms), or null. */
  due: number | null;
  points?: number | null;
}

export interface FirstPlan {
  /** The day the plan is for (YYYY-MM-DD, student's zone). */
  day: string;
  /** "Tonight", "This afternoon", "Tomorrow morning". */
  when: string;
  picks: (PlanInput & { minutes: number })[];
  minutes: number;
  text: string;
}

/** A rough first guess at how long a piece of work takes, from its name. */
export function guessMinutes(title: string): number {
  const t = title.toLowerCase();
  if (/\b(essay|paper|project|presentation|research|portfolio)\b/.test(t)) return 60;
  if (/\b(lab|write-?up|report)\b/.test(t)) return 45;
  if (/\b(read|reading|chapter|notes)\b/.test(t)) return 30;
  if (/\b(quiz|check-?in|exit ticket|poll|survey|discussion|reply|post)\b/.test(t)) return 15;
  if (/\b(test|exam|midterm|final)\b/.test(t)) return 45;
  return 30;
}

/** "about 45 min", "about 1 hr 15 min". Rounded to 5 minutes. */
export function aboutMinutes(min: number): string {
  const m = Math.max(5, Math.round(min / 5) * 5);
  if (m < 60) return `about ${m} min`;
  const h = Math.floor(m / 60);
  const rest = m % 60;
  return `about ${h} hr${rest ? ` ${rest} min` : ""}`;
}

function whenFor(study: StudyTime | null, now: DateTime): { day: DateTime; when: string } {
  const hour = now.hour;
  if (study === "morning") return hour < 11 ? { day: now, when: "This morning" } : { day: now.plus({ days: 1 }), when: "Tomorrow morning" };
  if (study === "afternoon" && hour < 15) return { day: now, when: "This afternoon" };
  if (hour < 5) return { day: now, when: "Today" };
  return { day: now, when: "Tonight" };
}

/** Long Canvas titles are cut at a word so the plan stays one glance. */
export function shortTitle(s: string, max = 56): string {
  const t = s.replace(/\s+/g, " ").trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max);
  const at = cut.lastIndexOf(" ");
  return `${(at > max * 0.6 ? cut.slice(0, at) : cut).replace(/[\s,.;:(\-]+$/, "")}…`;
}

/** Picks up to three things for the student's next study session. */
export function buildFirstPlan(items: PlanInput[], opts: { now: Date; timezone: string; study?: StudyTime | null; goal?: Goal | null }): FirstPlan {
  const now = DateTime.fromJSDate(opts.now).setZone(opts.timezone);
  const { day, when } = whenFor(opts.study ?? null, now);
  const horizon = (opts.goal === "ahead" ? 7 : 3) * 86_400_000;
  const start = opts.now.getTime();
  const soon = items.filter((i) => i.due != null && i.due >= start && i.due - start <= horizon);
  const order: Record<Goal, (a: PlanInput, b: PlanInput) => number> = {
    "on-time": (a, b) => a.due! - b.due!,
    grades: (a, b) => (b.points ?? 0) - (a.points ?? 0) || a.due! - b.due!,
    calm: (a, b) => guessMinutes(a.title) - guessMinutes(b.title) || a.due! - b.due!,
    ahead: (a, b) => a.due! - b.due!,
  };
  // Whatever is due in the next day comes first, whatever the goal; the
  // goal orders the rest.
  const urgent = soon.filter((i) => i.due! - start <= 30 * 3_600_000).sort((a, b) => a.due! - b.due!);
  const sorted = [...urgent, ...soon.filter((i) => !urgent.includes(i)).sort(order[opts.goal ?? "on-time"])];
  // A calm first session: at most three things and about 90 minutes.
  const picks: FirstPlan["picks"] = [];
  let total = 0;
  for (const item of sorted) {
    const minutes = guessMinutes(item.title);
    if (picks.length >= 3) break;
    // Something long waits; a shorter one after it may still fit.
    if (picks.length && total + minutes > 90) continue;
    picks.push({ ...item, minutes });
    total += minutes;
  }
  const iso = day.toISODate()!;
  if (!picks.length) {
    const next = items.filter((i) => i.due != null && i.due >= start).sort((a, b) => a.due! - b.due!)[0];
    const text = next
      ? `Nothing's due in the next few days. When you're ready, get a head start on ${shortTitle(next.title)}, due ${DateTime.fromMillis(next.due!).setZone(opts.timezone).toFormat("cccc")}.`
      : "You're all clear for now. New work shows up here as soon as Canvas has it.";
    return { day: iso, when, picks: [], minutes: 0, text };
  }
  const count = picks.length === 1 ? "1 thing" : `${picks.length} things`;
  const text = `${when}: ${count}, ${aboutMinutes(total)}. Start with ${shortTitle(picks[0].title)}${picks[0].course ? ` for ${shortTitle(picks[0].course, 40)}` : ""}.`;
  return { day: iso, when, picks, minutes: total, text };
}

/** The AI's rewording is only used if it keeps to the plan's shape. */
export function acceptAiPlan(text: string, plan: FirstPlan): string | null {
  const clean = text.replace(/\s+/g, " ").replace(/[*_#`]/g, "").replace(/\s*[—–]\s*/g, ", ").trim();
  if (clean.length < 20 || clean.length > 260) return null;
  if (plan.picks.length && !clean.toLowerCase().includes(plan.picks[0].title.toLowerCase().slice(0, 18))) return null;
  return clean;
}
