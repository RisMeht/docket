/*
 * The first-visit tour, as plain data and logic (no DOM, no React), so it
 * can be tested. The tour is split into chapters the student picks on the
 * welcome card; each chapter is a short run of steps.
 */

export type ChapterId = "basics" | "plan" | "ask" | "look" | "rewards";

export interface Chapter {
  id: ChapterId;
  title: string;
  /** One line on the welcome card. */
  blurb: string;
  /** Step ids, in order. They must exist in the step table. */
  steps: string[];
  /** Can't be turned off on the welcome card. */
  required?: boolean;
}

export const CHAPTERS: Chapter[] = [
  {
    id: "basics",
    title: "The basics",
    blurb: "Your next step, your list, and adding your own to-dos",
    steps: ["up-next", "today-tabs", "new-task", "type-task", "check-task", "open-assignment", "inside-assignment"],
    required: true,
  },
  {
    id: "plan",
    title: "Plan your week",
    blurb: "Calendar, planning tools and starring big things",
    steps: ["calendar", "plan-menu", "star"],
  },
  {
    id: "ask",
    title: "Search and ask",
    blurb: "Find anything fast and meet your assistant",
    steps: ["search", "assistant", "assistant-tips"],
  },
  {
    id: "look",
    title: "Make it yours",
    blurb: "Themes, glass and colors that change live",
    steps: ["customize", "scenes", "look-close"],
  },
  {
    id: "rewards",
    title: "Rewards",
    blurb: "XP, streaks, quests and the shop",
    steps: ["rewards", "rewards-nav"],
  },
];

export const CHAPTER_IDS = CHAPTERS.map((c) => c.id);

/** The first-visit tour on its own: three things (open a row, add a to-do,
 * ask the assistant), straight in with no welcome card. The full tour with
 * chapters is still in the account menu under Guide. */
export const QUICK_TOUR = ["open-assignment", "inside-assignment", "new-task", "type-task", "assistant"];

/** Chapters to offer: Rewards only in Fun (lib/fun-mode.ts). */
export function chaptersFor(fun: boolean): Chapter[] {
  return fun ? CHAPTERS : CHAPTERS.filter((c) => c.id !== "rewards");
}

export function chapterOf(stepId: string): Chapter | undefined {
  return CHAPTERS.find((c) => c.steps.includes(stepId));
}

/** The chapters to run, in tour order, always with the basics first. */
export function normalizeChapters(ids: readonly string[]): ChapterId[] {
  const want = new Set(ids);
  return CHAPTERS.filter((c) => c.required || want.has(c.id)).map((c) => c.id);
}

/** Chapters picked on the welcome card, or one chapter replayed on its own
 * (then the basics aren't forced in). */
export function planFor(ids: readonly string[], opts: { only?: boolean } = {}): string[] {
  const chapters = opts.only ? CHAPTERS.filter((c) => ids.includes(c.id)).map((c) => c.id) : normalizeChapters(ids);
  return chapters.flatMap((id) => CHAPTERS.find((c) => c.id === id)!.steps);
}

/** What the card shows: which chapter, and where in it. Chapters are the
 * segments of the progress bar. */
export function progressAt(plan: readonly string[], index: number) {
  const segments = CHAPTERS.filter((c) => c.steps.some((s) => plan.includes(s))).map((c) => ({
    id: c.id,
    title: c.title,
    // In the plan's order (the quick tour opens a row before New task).
    steps: plan.filter((s) => c.steps.includes(s)),
  }));
  const id = plan[Math.min(Math.max(index, 0), plan.length - 1)];
  const at = segments.findIndex((s) => s.steps.includes(id));
  const seg = segments[at];
  const inChapter = seg ? seg.steps.indexOf(id) : 0;
  return {
    chapter: seg?.id ?? null,
    chapterTitle: seg?.title ?? "",
    chapterIndex: at,
    stepInChapter: inChapter + 1,
    chapterLength: seg?.steps.length ?? 0,
    /** For each chapter, 0 to 1 of the way through. */
    fill: segments.map((s, i) => ({ id: s.id, title: s.title, value: i < at ? 1 : i > at ? 0 : (inChapter + 1) / s.steps.length })),
  };
}

/** Rough time for a set of chapters, for the welcome card. Steps the
 * student does take longer than ones they read. */
export function estimateSeconds(plan: readonly string[], actionSteps: ReadonlySet<string>): number {
  return plan.reduce((t, id) => t + (actionSteps.has(id) ? 9 : 5), 0);
}

export function formatEstimate(seconds: number): string {
  if (seconds < 50) return "under a minute";
  const min = Math.round(seconds / 60);
  return min <= 1 ? "about a minute" : `about ${min} minutes`;
}

/** Chapters every step of which has been done or passed in this run. */
export function finishedChapters(plan: readonly string[], reached: number): ChapterId[] {
  return CHAPTERS.filter((c) => {
    const inPlan = c.steps.filter((s) => plan.includes(s));
    return inPlan.length > 0 && inPlan.every((s) => plan.indexOf(s) < reached);
  }).map((c) => c.id);
}

/* A tour in progress survives a reload (a sync, a sign-in refresh, the
 * student pressing refresh) for half an hour. */
export interface SavedRun {
  phase: "welcome" | "steps" | "finish";
  plan: string[];
  index: number;
  done: string[];
  at: number;
}

export const RUN_TTL = 30 * 60_000;

export function parseRun(raw: string | null, now: number, known: ReadonlySet<string>): SavedRun | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as Partial<SavedRun>;
    if (!v || typeof v !== "object") return null;
    if (v.phase !== "welcome" && v.phase !== "steps" && v.phase !== "finish") return null;
    if (typeof v.at !== "number" || now - v.at > RUN_TTL || v.at > now + 60_000) return null;
    const plan = Array.isArray(v.plan) ? v.plan.filter((s): s is string => typeof s === "string" && known.has(s)) : [];
    if (v.phase === "steps" && plan.length === 0) return null;
    const index = typeof v.index === "number" && Number.isFinite(v.index) ? Math.min(Math.max(Math.floor(v.index), 0), Math.max(plan.length - 1, 0)) : 0;
    const done = Array.isArray(v.done) ? v.done.filter((s): s is string => typeof s === "string" && known.has(s)) : [];
    return { phase: v.phase, plan, index, done, at: v.at };
  } catch {
    return null;
  }
}

/** Chapters finished on earlier runs, from localStorage. */
export function parseSeenChapters(raw: string | null): ChapterId[] {
  if (!raw) return [];
  try {
    const v = JSON.parse(raw);
    return Array.isArray(v) ? CHAPTER_IDS.filter((id) => v.includes(id)) : [];
  } catch {
    return [];
  }
}

/** The welcome card's personal line, from the student's real work. */
export function welcomeLine(input: {
  connected: boolean;
  assignments: { dueAt: string | null; courseId?: string | null; done?: boolean }[];
  now: number;
}): string {
  if (!input.connected) return "Connect Canvas from the card on Today (about a minute) and your assignments show up here on their own.";
  const week = input.now + 7 * 86400_000;
  const due = input.assignments.filter((a) => {
    if (a.done || !a.dueAt) return false;
    const t = Date.parse(a.dueAt);
    return t >= input.now && t <= week;
  });
  const classes = new Set(input.assignments.map((a) => a.courseId).filter(Boolean)).size;
  if (input.assignments.length === 0) return "Docket is bringing in your classes from Canvas. They'll show up in a moment.";
  if (due.length === 0) return `Docket found ${classes === 1 ? "your class" : `your ${classes} classes`} and nothing is due this week. Nice.`;
  return `Docket found ${classes === 1 ? "your class" : `your ${classes} classes`}, with ${due.length} ${due.length === 1 ? "thing" : "things"} due in the next week. Here's how to stay on top of ${due.length === 1 ? "it" : "them"}.`;
}

/** Whether Today opens the full tour on its own: a new account (first 3
 * days) that hasn't seen it, isn't mid-run and didn't arrive on a link to
 * one item. Finishing onboarding doesn't count as seeing it. */
export function shouldAutoTour(o: { joined: string | Date | null; now: number; seen: boolean; running: boolean; deepLink: boolean; onboarding: boolean }): boolean {
  if (o.onboarding || !o.joined || o.seen || o.running || o.deepLink) return false;
  return o.now - new Date(o.joined).getTime() <= 3 * 86400_000;
}
