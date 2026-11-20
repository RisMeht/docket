/**
 * Docket Rewards engine: XP, streaks, quests, badges and levels.
 *
 * One idea: XP is DERIVED from what the student has actually done, never
 * awarded by a click. The same pure function runs in the browser (for the
 * UI) and on the server (to check a purchase), so undoing a check-off takes
 * its XP back, redoing it gives it back exactly once, and no click handler
 * can be tricked into paying twice. Only what the student has *spent* or
 * *unlocked* is stored (see server.ts).
 *
 * The anti-farming rules (all enforced below, all unit-tested):
 *  - tasks must be 15+ minutes old when finished, one per title per day,
 *    5 a day, 30 XP a day;
 *  - 12 assignments a day, and a ceiling of 200 activity XP a day;
 *  - the early bonus is only paid for verified turn-ins (a Canvas or Docket
 *    submission), never for a self-reported check-off;
 *  - a self-reported check-off of something due 7+ days away earns nothing;
 *  - "clear the day" and "clean week" need real assignments due;
 *  - nothing before the student's `startedAt` counts.
 */
import { DateTime } from "luxon";

// ---------------------------------------------------------------- inputs

export interface RAssignment {
  id: string;
  name: string;
  dueAt: string | null;
  /** status === "completed" */
  completed: boolean;
  completedAt: string | null;
  submittedAt: string | null;
  points: number | null;
  excused: boolean;
  /** Handed in through Canvas (upload, text, quiz...), so a real turn-in
   * can be confirmed. On paper / nothing to hand in is not digital. */
  digital?: boolean;
}

export interface RTask {
  id: string;
  title: string;
  createdAt: string;
  completed: boolean;
  completedAt: string | null;
  steps: number;
  focusMinutes: number | null;
}

export interface RState {
  /** ISO time the student first opened Rewards: nothing earlier counts. */
  startedAt: string;
  /** Badge ids whose one-time bonus has been awarded (kept even if undone). */
  awarded: string[];
  /** Weekdays covered by a streak freeze (yyyy-mm-dd). */
  frozenDays: string[];
  /** Gem Rush windows (ISO start and end). Work finished inside one pays
   * double gems, as a bonus that never changes level or league XP. */
  boosts?: { start: string; end: string }[];
}

// ---------------------------------------------------------------- tuning

export const RULES = {
  welcomeGift: 100,
  assignmentBase: 10,
  pointsPerBonus: 2,
  pointsBonusMax: 5,
  earlyOnTime: 3,
  earlyOneDay: 6,
  earlyThreeDays: 10,
  turnedIn: 5,
  taskBase: 6,
  taskStepMax: 5,
  taskFocusPerMinutes: 5,
  taskFocusMax: 10,
  taskMinAgeMs: 15 * 60_000,
  tasksPerDay: 5,
  taskXpPerDay: 30,
  assignmentsPerDay: 12,
  dailyCeiling: 200,
  selfReportHorizonDays: 7,
  /** Self-reported check-offs of Canvas-submitted work pay this share until Canvas confirms the turn-in. */
  unverifiedShare: 0.5,
  taskLeaguePerDay: 15,
  streakBonusPer: 2,
  streakBonusMaxDays: 10,
  clearTheDay: 15,
  clearTheDayMinDue: 2,
  cleanWeek: 40,
  cleanWeekMinDue: 3,
  questXp: 10,
  allQuestsXp: 20,
  maxFreezes: 2,
  /** Most bonus gems one Gem Rush can pay. */
  boostCap: 300,
} as const;

// ---------------------------------------------------------------- levels

const LEVEL_CURVE = 60;
const LEVEL_POWER = 1.6;

/** Total XP at which `level` begins (level 1 starts at 0). */
export function levelStart(level: number): number {
  return level <= 1 ? 0 : Math.round(LEVEL_CURVE * Math.pow(level - 1, LEVEL_POWER));
}

export function levelFor(xp: number): number {
  let level = 1;
  while (levelStart(level + 1) <= xp) level++;
  return level;
}

const TITLES = [
  { from: 1, name: "Rookie" },
  { from: 3, name: "Planner" },
  { from: 6, name: "Scholar" },
  { from: 10, name: "Strategist" },
  { from: 15, name: "Overachiever" },
  { from: 20, name: "Master" },
  { from: 30, name: "Legend" },
];
export function levelTitle(level: number): string {
  let name = TITLES[0].name;
  for (const t of TITLES) if (level >= t.from) name = t.name;
  return name;
}

// ---------------------------------------------------------------- output

export interface XpEvent {
  /** ISO time the XP was earned (the completion, or the end of that day). */
  at: string;
  day: string;
  label: string;
  xp: number;
  kind: "assignment" | "task" | "streak" | "day" | "week" | "quest" | "badge" | "gift";
  /** Counts toward League XP: confirmed work only. */
  lg?: boolean;
}

export interface Quest {
  id: string;
  title: string;
  hint: string;
  done: boolean;
  /** 0..1 */
  progress: number;
  xp: number;
}

export interface BadgeStatus {
  id: string;
  name: string;
  desc: string;
  group: "Getting started" | "Milestones" | "Streaks" | "Craft";
  bonus: number;
  value: number;
  goal: number;
  earned: boolean;
}

export interface Progress {
  earned: number;
  /** Bonus gems from Gem Rush: spendable, but never counted for level. */
  bonus: number;
  level: number;
  levelTitle: string;
  levelFrom: number;
  levelTo: number;
  /** 0..1 within the current level */
  levelProgress: number;
  streak: number;
  longestStreak: number;
  /** true if nothing has been done today yet but the streak is alive */
  streakAtRisk: boolean;
  today: string;
  todayDone: number;
  todayXp: number;
  activeDays: string[];
  quests: Quest[];
  badges: BadgeStatus[];
  events: XpEvent[];
  /** Weekdays that broke the streak and could still be covered by freezes. */
  uncovered: string[];
  stats: Stats;
}

export interface Stats {
  assignmentsDone: number;
  tasksDone: number;
  totalDone: number;
  early: number;
  turnIns: number;
  perfectDays: number;
  cleanWeeks: number;
  comebacks: number;
  focusMinutes: number;
}

// ---------------------------------------------------------------- helpers

const dayOf = (iso: string, tz: string) => DateTime.fromISO(iso, { zone: "utc" }).setZone(tz).toISODate()!;
const isWeekend = (day: string) => DateTime.fromISO(day).weekday >= 6;
const addDays = (day: string, n: number) => DateTime.fromISO(day).plus({ days: n }).toISODate()!;
const normTitle = (t: string) => t.trim().toLowerCase().replace(/\s+/g, " ");

function* eachDay(from: string, to: string) {
  let d = from;
  while (d <= to) {
    yield d;
    d = addDays(d, 1);
  }
}

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

// ---------------------------------------------------------------- quests

type Counted = { kind: "assignment" | "task"; at: string; hour: number; dueDay: string | null; day: string; early: boolean };

const QUEST_POOL: { id: string; title: string; hint: string; goal: number; measure: (c: Counted[]) => number }[] = [
  { id: "two", title: "Finish 2 things", hint: "Any assignments or tasks", goal: 2, measure: (c) => c.length },
  { id: "three", title: "Finish 3 things", hint: "A bigger day", goal: 3, measure: (c) => c.length },
  { id: "task", title: "Finish a task", hint: "One from your own list", goal: 1, measure: (c) => c.filter((x) => x.kind === "task").length },
  { id: "today", title: "Do something due today", hint: "An assignment that's due today", goal: 1, measure: (c) => c.filter((x) => x.kind === "assignment" && x.dueDay === x.day).length },
  { id: "ahead", title: "Get ahead", hint: "Finish something due another day", goal: 1, measure: (c) => c.filter((x) => x.kind === "assignment" && x.dueDay && x.dueDay > x.day).length },
  { id: "morning", title: "Start the day early", hint: "Finish something before noon", goal: 1, measure: (c) => c.filter((x) => x.hour < 12).length },
];

/** Three quests for a day, the same for a given date and student. */
export function questsFor(day: string, seedKey: string) {
  const rnd = mulberry32(hash(`${seedKey}:${day}`));
  const pool = [...QUEST_POOL];
  const picked: typeof QUEST_POOL = [];
  // Always one easy one, so a quiet day still has something reachable.
  const easy = pool.filter((q) => q.id === "two" || q.id === "task");
  const first = easy[Math.floor(rnd() * easy.length)];
  picked.push(first);
  pool.splice(pool.indexOf(first), 1);
  while (picked.length < 3) picked.push(pool.splice(Math.floor(rnd() * pool.length), 1)[0]);
  return picked;
}

// ---------------------------------------------------------------- badges

type BadgeDef = { id: string; name: string; desc: string; group: BadgeStatus["group"]; bonus: number; goal: number; value: (s: Stats & { streak: number; level: number }) => number };
const done = (id: string, n: number, bonus: number, name: string): BadgeDef => ({ id, name, desc: `Finish ${n} things`, group: "Milestones", bonus, goal: n, value: (s) => s.totalDone });
const streak = (id: string, n: number, bonus: number, name: string): BadgeDef => ({ id, name, desc: `${n} days in a row`, group: "Streaks", bonus, goal: n, value: (s) => s.streak });

export const BADGES: BadgeDef[] = [
  { id: "first", name: "First one", desc: "Finish your first thing", group: "Getting started", bonus: 5, goal: 1, value: (s) => s.totalDone },
  { id: "first-task", name: "Your own list", desc: "Finish a task you made", group: "Getting started", bonus: 5, goal: 1, value: (s) => s.tasksDone },
  { id: "first-turnin", name: "Handed in", desc: "Turn something in", group: "Getting started", bonus: 10, goal: 1, value: (s) => s.turnIns },
  done("done-10", 10, 15, "Getting going"),
  done("done-50", 50, 40, "On a roll"),
  done("done-100", 100, 75, "Centurion"),
  done("done-250", 250, 150, "Unstoppable"),
  done("done-500", 500, 300, "Legendary"),
  streak("streak-3", 3, 10, "Three in a row"),
  streak("streak-7", 7, 30, "A full week"),
  streak("streak-14", 14, 60, "Two weeks strong"),
  streak("streak-30", 30, 150, "Thirty days"),
  streak("streak-60", 60, 300, "Sixty days"),
  { id: "early-10", name: "Early bird", desc: "Turn in 10 things a day or more early", group: "Craft", bonus: 40, goal: 10, value: (s) => s.early },
  { id: "perfect-5", name: "Clean sweeps", desc: "Clear 5 days", group: "Craft", bonus: 40, goal: 5, value: (s) => s.perfectDays },
  { id: "perfect-20", name: "Day after day", desc: "Clear 20 days", group: "Craft", bonus: 120, goal: 20, value: (s) => s.perfectDays },
  { id: "clean-week", name: "Clean week", desc: "Finish a whole week with nothing missed", group: "Craft", bonus: 50, goal: 1, value: (s) => s.cleanWeeks },
  { id: "comeback", name: "Comeback", desc: "Finish something that was already late", group: "Craft", bonus: 15, goal: 1, value: (s) => s.comebacks },
  { id: "focus-10h", name: "Deep focus", desc: "Focus for 10 hours on tasks", group: "Craft", bonus: 80, goal: 600, value: (s) => s.focusMinutes },
  { id: "tasks-25", name: "Taskmaster", desc: "Finish 25 tasks", group: "Craft", bonus: 40, goal: 25, value: (s) => s.tasksDone },
  { id: "turnin-10", name: "Reliable", desc: "Turn in 10 assignments", group: "Craft", bonus: 40, goal: 10, value: (s) => s.turnIns },
  { id: "level-5", name: "Level 5", desc: "Reach level 5", group: "Milestones", bonus: 25, goal: 5, value: (s) => s.level },
  { id: "level-10", name: "Level 10", desc: "Reach level 10", group: "Milestones", bonus: 60, goal: 10, value: (s) => s.level },
  { id: "level-20", name: "Level 20", desc: "Reach level 20", group: "Milestones", bonus: 150, goal: 20, value: (s) => s.level },
];

// ---------------------------------------------------------------- the engine

export interface ComputeInput {
  assignments: RAssignment[];
  tasks: RTask[];
  state: RState;
  timezone: string;
  now: Date;
  /** Seeds the daily quests (the account id). */
  seed: string;
}

export function computeProgress({ assignments, tasks, state, timezone: tz, now, seed }: ComputeInput): Progress {
  const startedMs = new Date(state.startedAt).getTime();
  const today = DateTime.fromJSDate(now).setZone(tz).toISODate()!;
  const startDay = dayOf(state.startedAt, tz);
  const frozen = new Set(state.frozenDays);

  // ---- 1. what counts
  type Item = Counted & { id: string; label: string; xpBase: number; verified: boolean; digital: boolean; late: boolean; focus: number; instantMs: number };
  const byDay = new Map<string, Item[]>();
  const push = (it: Item) => {
    const list = byDay.get(it.day) ?? [];
    list.push(it);
    byDay.set(it.day, list);
  };

  for (const a of assignments) {
    if (!a.completed || a.excused) continue;
    const instantIso = a.submittedAt ?? a.completedAt;
    if (!instantIso) continue;
    const instantMs = new Date(instantIso).getTime();
    if (!(instantMs >= startedMs) || instantMs > now.getTime() + 60_000) continue;
    const verified = !!a.submittedAt;
    const dueMs = a.dueAt ? new Date(a.dueAt).getTime() : null;
    // A self-reported check-off of something far in the future earns nothing.
    if (!verified && dueMs !== null && dueMs - instantMs > RULES.selfReportHorizonDays * 86_400_000) continue;
    const day = dayOf(instantIso, tz);
    let xp = RULES.assignmentBase + Math.min(RULES.pointsBonusMax, Math.floor((a.points ?? 0) / RULES.pointsPerBonus));
    // Ticking something off that Canvas hasn't seen a turn-in for pays half;
    // the rest arrives when the submission is confirmed.
    if (!verified && a.digital) xp = Math.max(1, Math.floor(xp * RULES.unverifiedShare));
    let early = false;
    if (verified && dueMs !== null) {
      const lead = dueMs - instantMs;
      if (lead >= 3 * 86_400_000) xp += RULES.earlyThreeDays;
      else if (lead >= 86_400_000) xp += RULES.earlyOneDay;
      else if (lead >= 0) xp += RULES.earlyOnTime;
      early = lead >= 86_400_000;
    }
    if (verified) xp += RULES.turnedIn;
    push({
      id: `a:${a.id}`,
      kind: "assignment",
      at: instantIso,
      instantMs,
      day,
      hour: DateTime.fromISO(instantIso, { zone: "utc" }).setZone(tz).hour,
      dueDay: a.dueAt ? dayOf(a.dueAt, tz) : null,
      label: a.name,
      xpBase: xp,
      verified,
      digital: !!a.digital,
      early,
      late: dueMs !== null && instantMs > dueMs,
      focus: 0,
    });
  }

  for (const t of tasks) {
    if (!t.completed || !t.completedAt) continue;
    const instantMs = new Date(t.completedAt).getTime();
    if (!(instantMs >= startedMs) || instantMs > now.getTime() + 60_000) continue;
    // Tasks made and ticked in the same breath don't count.
    if (instantMs - new Date(t.createdAt).getTime() < RULES.taskMinAgeMs) continue;
    const focus = t.focusMinutes ?? 0;
    const xp = RULES.taskBase + Math.min(RULES.taskStepMax, t.steps) + Math.min(RULES.taskFocusMax, Math.floor(focus / RULES.taskFocusPerMinutes));
    push({
      id: `t:${t.id}`,
      kind: "task",
      at: t.completedAt,
      instantMs,
      day: dayOf(t.completedAt, tz),
      hour: DateTime.fromISO(t.completedAt, { zone: "utc" }).setZone(tz).hour,
      dueDay: null,
      label: t.title,
      xpBase: xp,
      verified: false,
      digital: false,
      early: false,
      late: false,
      focus,
    });
  }

  // ---- 2. per-day caps, in the order things were finished
  const events: XpEvent[] = [];
  const counted = new Map<string, Item[]>();
  const stats: Stats = { assignmentsDone: 0, tasksDone: 0, totalDone: 0, early: 0, turnIns: 0, perfectDays: 0, cleanWeeks: 0, comebacks: 0, focusMinutes: 0 };
  for (const [day, list] of byDay) {
    list.sort((a, b) => a.instantMs - b.instantMs);
    let activity = 0;
    let taskXp = 0;
    let tasks = 0;
    let assigns = 0;
    const seenTitles = new Set<string>();
    const keep: Item[] = [];
    for (const it of list) {
      if (it.kind === "assignment") {
        if (assigns >= RULES.assignmentsPerDay) continue;
        assigns++;
      } else {
        const title = normTitle(it.label);
        if (seenTitles.has(title) || tasks >= RULES.tasksPerDay) continue;
        seenTitles.add(title);
        tasks++;
      }
      let xp = it.xpBase;
      if (it.kind === "task") {
        xp = Math.max(0, Math.min(xp, RULES.taskXpPerDay - taskXp));
        taskXp += xp;
      }
      xp = Math.max(0, Math.min(xp, RULES.dailyCeiling - activity));
      activity += xp;
      keep.push(it);
      events.push({ at: it.at, day, label: it.label, xp, kind: it.kind, lg: it.kind === "task" ? true : it.verified || !it.digital });
      if (it.kind === "assignment") {
        stats.assignmentsDone++;
        if (it.verified) stats.turnIns++;
        if (it.early) stats.early++;
        if (it.late) stats.comebacks++;
      } else {
        stats.tasksDone++;
        stats.focusMinutes += it.focus;
      }
    }
    counted.set(day, keep);
  }
  stats.totalDone = stats.assignmentsDone + stats.tasksDone;

  // ---- 3. streak, walking forward so each day's bonus knows its streak
  const active = new Set([...counted.keys()].filter((d) => (counted.get(d)?.length ?? 0) > 0));
  let streak = 0;
  let longest = 0;
  for (const d of eachDay(startDay, today)) {
    if (active.has(d)) {
      streak++;
      longest = Math.max(longest, streak);
      const bonus = RULES.streakBonusPer * Math.min(streak, RULES.streakBonusMaxDays);
      if (streak >= 2) events.push({ at: counted.get(d)![0].at, day: d, label: `${streak} day streak`, xp: bonus, kind: "streak" });
    } else if (isWeekend(d) || frozen.has(d)) {
      // doesn't break it
    } else if (d < today) {
      streak = 0;
    }
  }
  // Weekdays inside the most recent gap that are breaking the streak
  // (candidates for a freeze): between the last two active days, and from
  // the last active day up to yesterday. A long gap is simply a lost streak.
  const uncovered: string[] = [];
  {
    const days = [...active].sort();
    const gap = (from: string, to: string) => {
      const out: string[] = [];
      for (const d of eachDay(addDays(from, 1), addDays(to, -1))) if (!isWeekend(d) && !frozen.has(d) && !active.has(d)) out.push(d);
      return out;
    };
    // Walk back from today through the gaps; the newest one that has a
    // breaking weekday in it is the one a freeze can still repair.
    const chain = [...days.filter((d) => d < today), ...(active.has(today) ? [today] : [])];
    const edges = [...chain.map((d, i) => [d, chain[i + 1] ?? today] as const)];
    for (let i = edges.length - 1; i >= 0; i--) {
      const [from, to] = edges[i];
      const g = gap(from, to);
      if (g.length) {
        uncovered.push(...g);
        break;
      }
    }
    if (uncovered.length > 3) uncovered.length = 0;
  }
  const streakAlive = streak > 0;
  const streakAtRisk = streakAlive && !active.has(today) && !isWeekend(today);

  // ---- 4. clear the day / clean week (assignments only)
  const dueByDay = new Map<string, RAssignment[]>();
  for (const a of assignments) {
    if (!a.dueAt || a.excused) continue;
    const d = dayOf(a.dueAt, tz);
    const list = dueByDay.get(d) ?? [];
    list.push(a);
    dueByDay.set(d, list);
  }
  const doneBefore = (a: RAssignment, endIso: string) => {
    if (!a.completed) return false;
    const at = a.submittedAt ?? a.completedAt;
    return !!at && new Date(at).getTime() <= new Date(endIso).getTime();
  };
  const endOfDay = (d: string) => DateTime.fromISO(d, { zone: tz }).endOf("day").toUTC().toISO()!;
  for (const [d, list] of dueByDay) {
    if (d < startDay || d > today || list.length < RULES.clearTheDayMinDue) continue;
    if (list.every((a) => doneBefore(a, endOfDay(d)))) {
      stats.perfectDays++;
      events.push({ at: endOfDay(d), day: d, label: "Cleared the day", xp: RULES.clearTheDay, kind: "day" });
    }
  }
  const weeks = new Map<string, RAssignment[]>();
  for (const [d, list] of dueByDay) {
    const monday = DateTime.fromISO(d).startOf("week").toISODate()!;
    weeks.set(monday, [...(weeks.get(monday) ?? []), ...list]);
  }
  for (const [monday, list] of weeks) {
    const sunday = addDays(monday, 6);
    if (monday < startDay || sunday >= today || list.length < RULES.cleanWeekMinDue) continue;
    if (list.every((a) => doneBefore(a, endOfDay(sunday)))) {
      stats.cleanWeeks++;
      events.push({ at: endOfDay(sunday), day: sunday, label: "Clean week", xp: RULES.cleanWeek, kind: "week" });
    }
  }

  // ---- 5. quests
  const questDayResult = (d: string) => {
    const c = (counted.get(d) ?? []) as Counted[];
    return questsFor(d, seed).map((q) => {
      const value = q.measure(c);
      return { q, value, done: value >= q.goal };
    });
  };
  for (const d of eachDay(startDay, today)) {
    const res = questDayResult(d);
    for (const r of res) if (r.done) events.push({ at: counted.get(d)?.[0]?.at ?? endOfDay(d), day: d, label: `Quest: ${r.q.title}`, xp: RULES.questXp, kind: "quest" });
    if (res.every((r) => r.done)) events.push({ at: endOfDay(d), day: d, label: "All three quests", xp: RULES.allQuestsXp, kind: "quest" });
  }
  const todayQuests: Quest[] = questDayResult(today).map((r) => ({
    id: r.q.id,
    title: r.q.title,
    hint: r.q.hint,
    done: r.done,
    progress: Math.min(1, r.value / r.q.goal),
    xp: RULES.questXp,
  }));

  // ---- 6. gift + badges + totals
  events.push({ at: state.startedAt, day: startDay, label: "Welcome gift", xp: RULES.welcomeGift, kind: "gift" });
  const baseXp = events.reduce((n, e) => n + e.xp, 0);
  const awarded = new Set(state.awarded);
  const statsWithLevel = { ...stats, streak: Math.max(streak, longest), level: levelFor(baseXp) };
  const badges: BadgeStatus[] = BADGES.map((b) => {
    const value = b.value(statsWithLevel);
    return { id: b.id, name: b.name, desc: b.desc, group: b.group, bonus: b.bonus, value: Math.min(value, b.goal), goal: b.goal, earned: value >= b.goal || awarded.has(b.id) };
  });
  for (const b of badges) if (b.earned) events.push({ at: now.toISOString(), day: today, label: `Badge: ${b.name}`, xp: b.bonus, kind: "badge" });
  const earned = events.reduce((n, e) => n + e.xp, 0);

  // Gem Rush: work done inside a boost window pays double, up to the cap.
  let bonus = 0;
  for (const b of state.boosts ?? []) {
    let got = 0;
    const from = Date.parse(b.start), to = Date.parse(b.end);
    for (const e of events) {
      const t = Date.parse(e.at);
      if (e.kind === "badge" || e.kind === "gift" || !(t >= from && t < to)) continue;
      got += e.xp;
    }
    bonus += Math.min(RULES.boostCap, got);
  }

  const level = levelFor(earned);
  const levelFrom = levelStart(level);
  const levelTo = levelStart(level + 1);
  events.sort((x, y) => (x.at < y.at ? 1 : -1));
  const todayList = counted.get(today) ?? [];

  return {
    earned,
    bonus,
    level,
    levelTitle: levelTitle(level),
    levelFrom,
    levelTo,
    levelProgress: (earned - levelFrom) / (levelTo - levelFrom),
    streak,
    longestStreak: longest,
    streakAtRisk,
    today,
    todayDone: todayList.length,
    todayXp: events.filter((e) => e.day === today && e.kind !== "badge" && e.kind !== "gift").reduce((n, e) => n + e.xp, 0),
    activeDays: [...active].sort(),
    quests: todayQuests,
    badges,
    events,
    uncovered,
    stats,
  };
}

// ---------------------------------------------------------------- adapters

type AssignmentLike = { id: string; name: string; dueAt: string | null; status: string; completedAt: string | null; submittedAt: string | null; pointsPossible: number | null; excused: boolean; submissionTypes?: string[] };
export function toRAssignment(a: AssignmentLike): RAssignment {
  return { id: a.id, name: a.name, dueAt: a.dueAt, completed: a.status === "completed", completedAt: a.completedAt, submittedAt: a.submittedAt, points: a.pointsPossible, excused: a.excused, digital: isDigital(a.submissionTypes) };
}
type TaskLike = { id: string; title: string; createdAt: string; completed: boolean; completedAt: string | null; subtasks: { done: boolean }[]; focusMinutes: number | null };
export function toRTask(t: TaskLike): RTask {
  return { id: t.id, title: t.title, createdAt: t.createdAt, completed: t.completed, completedAt: t.completedAt, steps: t.subtasks.filter((s) => s.done).length, focusMinutes: t.focusMinutes };
}

const NOT_DIGITAL = new Set(["none", "not_graded", "on_paper", ""]);
/** Does handing this in happen through Canvas (so it can be confirmed)? */
export function isDigital(types: string[] | undefined): boolean {
  return Array.isArray(types) && types.length > 0 && types.some((t) => !NOT_DIGITAL.has(t));
}

// ---------------------------------------------------------------- leagues

/** League XP for the week starting `monday` (a yyyy-mm-dd in the student's
 * zone): confirmed work only, and tasks capped per day. */
export function leagueXpForWeek(events: XpEvent[], monday: string): number {
  const end = DateTime.fromISO(monday).plus({ days: 7 }).toISODate()!;
  let total = 0;
  const taskDay = new Map<string, number>();
  for (const e of events) {
    if (!e.lg || e.day < monday || e.day >= end || e.xp <= 0) continue;
    if (e.kind === "task") {
      const used = taskDay.get(e.day) ?? 0;
      const take = Math.max(0, Math.min(e.xp, RULES.taskLeaguePerDay - used));
      taskDay.set(e.day, used + take);
      total += take;
    } else total += e.xp;
  }
  return total;
}

export const LEAGUES = [
  { id: 0, name: "Bronze", from: "#fdba74", to: "#c2410c" },
  { id: 1, name: "Silver", from: "#e2e8f0", to: "#64748b" },
  { id: 2, name: "Gold", from: "#fde68a", to: "#d97706" },
  { id: 3, name: "Sapphire", from: "#93c5fd", to: "#1d4ed8" },
  { id: 4, name: "Ruby", from: "#fda4af", to: "#be123c" },
  { id: 5, name: "Emerald", from: "#6ee7b7", to: "#047857" },
  { id: 6, name: "Amethyst", from: "#d8b4fe", to: "#6d28d9" },
  { id: 7, name: "Pearl", from: "#fbcfe8", to: "#a8a29e" },
  { id: 8, name: "Obsidian", from: "#a1a1aa", to: "#18181b" },
  { id: 9, name: "Diamond", from: "#a5f3fc", to: "#6366f1" },
] as const;

/** How many finishers move up and down in a group of `size`. */
/** Every league, lowest to highest (Diamond last). */
export const ALL_TIERS: number[] = LEAGUES.map((l) => l.id);

/** How many move up and down from a group. `ladder` is the leagues in use,
 * lowest first (the owner can turn some off); the top one (always Diamond)
 * has nowhere to go up, and the bottom one nowhere to go down. */
export function leagueMoves(size: number, tier: number, ladder: number[] = ALL_TIERS) {
  const top = ladder[ladder.length - 1] ?? LEAGUES.length - 1;
  const bottom = ladder[0] ?? 0;
  const up = tier >= top ? 0 : Math.max(1, Math.min(10, Math.ceil(size * 0.33)));
  const down = tier <= bottom || size < 8 ? 0 : Math.min(5, Math.floor(size * 0.17));
  return { up, down };
}
