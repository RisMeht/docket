import { prisma } from "@/lib/prisma";
import { classifyAssignment } from "@/lib/status";
import { serializeTask } from "@/lib/task-dto";
import { computeProgress, levelFor, toRAssignment, toRTask, RULES, type Progress, type RState } from "@/lib/rewards/engine";
import { DEFAULT_EQUIPPED, itemById, type Equipped } from "@/lib/rewards/catalog";

/* One small table, created on demand (additive, IF NOT EXISTS; approved by
   Rishaan on Oct 13 like the calendar events table). Dates and lists are
   stored as TEXT so SQLite and Postgres behave the same. */
const SQL = [
  `CREATE TABLE IF NOT EXISTS "RewardState" (
    "userId" TEXT NOT NULL PRIMARY KEY,
    "startedAt" TEXT NOT NULL,
    "spent" INTEGER NOT NULL DEFAULT 0,
    "unlocked" TEXT NOT NULL DEFAULT '[]',
    "equipped" TEXT NOT NULL DEFAULT '{}',
    "freezes" INTEGER NOT NULL DEFAULT 0,
    "frozenDays" TEXT NOT NULL DEFAULT '[]',
    "awarded" TEXT NOT NULL DEFAULT '[]',
    "celebratedLevel" INTEGER NOT NULL DEFAULT 1,
    "updatedAt" TEXT NOT NULL
  )`,
];

const sqlite = () => (process.env.DATABASE_URL ?? "").startsWith("file:");
/** Positional placeholder: "?" for SQLite, "$n" for Postgres (params are
 * always listed in the order they appear). */
const ph = (n: number) => (sqlite() ? "?" : `$${n}`);

let ready = false;
async function ensure() {
  if (ready) return;
  for (const s of SQL) await prisma.$executeRawUnsafe(s);
  ready = true;
}

export interface StoredState {
  startedAt: string;
  spent: number;
  unlocked: string[];
  equipped: Equipped;
  freezes: number;
  frozenDays: string[];
  awarded: string[];
  celebratedLevel: number;
}

type Row = { userId: string; startedAt: string; spent: number | bigint; unlocked: string; equipped: string; freezes: number | bigint; frozenDays: string; awarded: string; celebratedLevel: number | bigint };
const list = (s: string): string[] => {
  try {
    const v = JSON.parse(s);
    return Array.isArray(v) ? v.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
};
const parse = (r: Row): StoredState => {
  let eq: Partial<Equipped> = {};
  try {
    eq = JSON.parse(r.equipped);
  } catch {}
  return {
    startedAt: r.startedAt,
    spent: Number(r.spent),
    unlocked: list(r.unlocked),
    equipped: { ...DEFAULT_EQUIPPED, ...eq },
    freezes: Number(r.freezes),
    frozenDays: list(r.frozenDays),
    awarded: list(r.awarded),
    celebratedLevel: Number(r.celebratedLevel),
  };
}

export async function readState(userId: string): Promise<StoredState | null> {
  await ensure();
  const rows = await prisma.$queryRawUnsafe<Row[]>(`SELECT * FROM "RewardState" WHERE "userId" = ${ph(1)}`, userId);
  return rows[0] ? parse(rows[0]) : null;
}

/** First open of Rewards: start counting now and bring the current scene along. */
export async function startState(userId: string, currentScene: string | null): Promise<StoredState> {
  await ensure();
  const now = new Date().toISOString();
  const unlocked = currentScene && itemById(`scene-${currentScene}`) ? [`scene-${currentScene}`] : [];
  await prisma.$executeRawUnsafe(
    `INSERT INTO "RewardState" ("userId","startedAt","unlocked","celebratedLevel","updatedAt") VALUES (${ph(1)},${ph(2)},${ph(3)},${ph(4)},${ph(5)}) ON CONFLICT ("userId") DO NOTHING`,
    userId,
    now,
    JSON.stringify(unlocked),
    // The welcome gift's level isn't a "level up" worth a fanfare.
    levelFor(RULES.welcomeGift),
    now
  );
  return (await readState(userId))!;
}

async function save(userId: string, patch: Partial<Pick<StoredState, "unlocked" | "equipped" | "frozenDays" | "awarded" | "celebratedLevel">> & { spentDelta?: number; freezeDelta?: number }) {
  const cur = (await readState(userId))!;
  await prisma.$executeRawUnsafe(
    `UPDATE "RewardState" SET "spent" = ${ph(1)}, "unlocked" = ${ph(2)}, "equipped" = ${ph(3)}, "freezes" = ${ph(4)}, "frozenDays" = ${ph(5)}, "awarded" = ${ph(6)}, "celebratedLevel" = ${ph(7)}, "updatedAt" = ${ph(8)} WHERE "userId" = ${ph(9)}`,
    cur.spent + (patch.spentDelta ?? 0),
    JSON.stringify(patch.unlocked ?? cur.unlocked),
    JSON.stringify(patch.equipped ?? cur.equipped),
    Math.max(0, Math.min(RULES.maxFreezes, cur.freezes + (patch.freezeDelta ?? 0))),
    JSON.stringify(patch.frozenDays ?? cur.frozenDays),
    JSON.stringify(patch.awarded ?? cur.awarded),
    Math.max(cur.celebratedLevel, patch.celebratedLevel ?? 0),
    new Date().toISOString(),
    userId
  );
}

/** Recomputes earned XP from the database with the same engine the browser
 * uses, so a purchase never trusts a number sent from the client. */
async function serverProgress(userId: string, timezone: string, stored: StoredState): Promise<Progress> {
  const [assignments, tasks] = await Promise.all([
    prisma.assignment.findMany({
      where: { userId, deletedAt: null, course: { isActive: true, archived: false } },
      select: { id: true, name: true, dueAt: true, completedAt: true, submittedAt: true, pointsPossible: true, excused: true, missingFlag: true, completedOverride: true, submissionStatus: true, submissionTypes: true },
    }),
    prisma.task.findMany({ where: { userId } }),
  ]);
  const ra = assignments.map((a) => {
    const types = JSON.parse(a.submissionTypes) as string[];
    const status = classifyAssignment({ dueAt: a.dueAt, submissionTypes: types, submissionStatus: a.submissionStatus, excused: a.excused, missingFlag: a.missingFlag, completedOverride: a.completedOverride }, timezone);
    return toRAssignment({ id: a.id, name: a.name, dueAt: a.dueAt?.toISOString() ?? null, status, completedAt: a.completedAt?.toISOString() ?? null, submittedAt: a.submittedAt?.toISOString() ?? null, pointsPossible: a.pointsPossible, excused: a.excused });
  });
  const rt = tasks.map((t) => {
    const full = serializeTask(t);
    return toRTask({ id: t.id, title: t.title, createdAt: t.createdAt.toISOString(), completed: t.completed, completedAt: t.completedAt?.toISOString() ?? null, subtasks: full.subtasks, focusMinutes: t.focusMinutes });
  });
  const state: RState = { startedAt: stored.startedAt, awarded: stored.awarded, frozenDays: stored.frozenDays };
  return computeProgress({ assignments: ra, tasks: rt, state, timezone, now: new Date(), seed: stored.startedAt });
}

export type Action =
  | { type: "start"; scene?: string | null }
  | { type: "buy"; id: string }
  | { type: "equip"; slot: keyof Equipped; id: string | null }
  | { type: "use-freeze"; days: string[] }
  | { type: "celebrate"; level?: number; badges?: string[] };

export async function applyAction(userId: string, timezone: string, action: Action): Promise<{ ok: true; state: StoredState } | { ok: false; error: string }> {
  if (action.type === "start") return { ok: true, state: (await readState(userId)) ?? (await startState(userId, action.scene ?? null)) };
  const stored = await readState(userId);
  if (!stored) return { ok: false, error: "Open Rewards first" };

  if (action.type === "buy") {
    const item = itemById(action.id);
    if (!item || item.price <= 0) return { ok: false, error: "That isn't for sale" };
    if (stored.unlocked.includes(item.id) && item.kind !== "freeze") return { ok: false, error: "You already own that" };
    const p = await serverProgress(userId, timezone, stored);
    if (item.minLevel && p.level < item.minLevel) return { ok: false, error: `Reach level ${item.minLevel} first` };
    if (item.kind === "freeze" && stored.freezes >= RULES.maxFreezes) return { ok: false, error: `You can hold ${RULES.maxFreezes} freezes` };
    // Atomic: only spends if the balance covers it, so two quick taps can't both pass.
    const spentAfter = stored.spent + item.price;
    if (spentAfter > p.earned) return { ok: false, error: "Not enough XP yet" };
    const changed = await prisma.$executeRawUnsafe(`UPDATE "RewardState" SET "spent" = "spent" + ${ph(1)}, "updatedAt" = ${ph(2)} WHERE "userId" = ${ph(3)} AND "spent" = ${ph(4)}`, item.price, new Date().toISOString(), userId, stored.spent);
    if (!changed) return { ok: false, error: "Try again" };
    if (item.kind === "freeze") await save(userId, { freezeDelta: 1 });
    else await save(userId, { unlocked: [...stored.unlocked, item.id] });
    return { ok: true, state: (await readState(userId))! };
  }

  if (action.type === "equip") {
    const id = action.id;
    if (id) {
      const item = itemById(id);
      const kindOk = item && ({ icon: "icon", frame: "frame", effect: "effect", title: "title" } as const)[action.slot] === item.kind;
      if (!item || !kindOk) return { ok: false, error: "Can't equip that there" };
      if (item.kind === "title") {
        const p = await serverProgress(userId, timezone, stored);
        if (!p.badges.find((b) => b.id === item.badge)?.earned) return { ok: false, error: "Earn the badge first" };
      } else if (!stored.unlocked.includes(id)) return { ok: false, error: "Unlock it first" };
    }
    await save(userId, { equipped: { ...stored.equipped, [action.slot]: id } });
    return { ok: true, state: (await readState(userId))! };
  }

  if (action.type === "use-freeze") {
    const p = await serverProgress(userId, timezone, stored);
    const days = action.days.filter((d) => p.uncovered.includes(d));
    if (!days.length || days.length > stored.freezes) return { ok: false, error: "No freeze needed" };
    await save(userId, { frozenDays: [...stored.frozenDays, ...days], freezeDelta: -days.length });
    return { ok: true, state: (await readState(userId))! };
  }

  // celebrate: remember which level-ups and badges have been shown / paid
  const p = await serverProgress(userId, timezone, stored);
  const earnedIds = new Set(p.badges.filter((b) => b.earned).map((b) => b.id));
  const badges = (action.badges ?? []).filter((id) => earnedIds.has(id));
  await save(userId, { awarded: [...new Set([...stored.awarded, ...badges])], celebratedLevel: Math.min(action.level ?? 0, p.level) });
  return { ok: true, state: (await readState(userId))! };
}
