import { RULES, type Progress } from "@/lib/rewards/engine";

/**
 * Today's XP against the daily limits, read from the events the engine
 * already produced (no new rules). Under Fair XP the only limits a student
 * can really reach are on tasks: RULES.taskXpPerDay XP and
 * RULES.tasksPerDay tasks a day. Assignments are bounded by their
 * class-week pools instead; the activity ceiling is only a guard against
 * broken data, so it's reported but rarely shown.
 */
export interface TodayCap {
  /** Everything earned today (work, streak, quests, bonuses). */
  xp: number;
  /** XP from tasks today, and its daily limit. */
  taskXp: number;
  taskXpCap: number;
  /** Tasks counted today, and the daily count limit. */
  tasks: number;
  tasksCap: number;
  /** Tasks won't pay any more XP today. */
  tasksCapped: boolean;
  /** Assignment and task XP today hit the overall daily ceiling. */
  ceilingHit: boolean;
}

export function todayCap(p: Pick<Progress, "events" | "today" | "todayXp">, now = Date.now()): TodayCap {
  const today = p.events.filter((e) => e.day === p.today);
  const taskEvents = today.filter((e) => e.kind === "task");
  const taskXp = taskEvents.reduce((n, e) => n + e.xp, 0);
  const activity = today.filter((e) => e.kind === "task" || e.kind === "assignment").reduce((n, e) => n + e.xp, 0);
  const ceiling = now >= Date.parse(RULES.fair.from) ? RULES.fair.dailyCeiling : RULES.dailyCeiling;
  return {
    xp: p.todayXp,
    taskXp,
    taskXpCap: RULES.taskXpPerDay,
    tasks: taskEvents.length,
    tasksCap: RULES.tasksPerDay,
    tasksCapped: taskXp >= RULES.taskXpPerDay || taskEvents.length >= RULES.tasksPerDay,
    ceilingHit: activity >= ceiling,
  };
}
