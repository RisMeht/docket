import { prisma } from "@/lib/prisma";
import { classifyAssignment } from "@/lib/status";
import { serializeTask } from "@/lib/task-dto";
import { computeProgress, levelFor, toRAssignment, toRTask, RULES, type Progress, type RState } from "@/lib/rewards/engine";
import { DateTime } from "luxon";
import { capFocus } from "@/lib/rewards/focus-cap";
import { BUNDLE_LEVEL, SHOP, winterItem, DEFAULT_EQUIPPED, DEFAULT_PREFS, MYSTERY_ODDS, availability, bundlePrice, featuredSet, setPieces, itemById, maxFreezesFor, MYSTERY_POOL, pickWeighted, priceFor, SLOT_KIND, type Equipped, type RewardPrefs, type ShopItem, type Slot } from "@/lib/rewards/catalog";
import { TIERS } from "@/lib/guide-tiers";
import { SEASON, passState, seasonLive } from "@/lib/rewards/pass";
import { ADVENT, EMPTY_HOLIDAY, HOLIDAY, adventDoors, canes, holidayOn, seasonFresh } from "@/lib/rewards/holiday";
import { companionGems, logPet } from "@/lib/rewards/pets";
import { displayName } from "@/lib/rewards/league-rules";
import { guideTierFromJson, tierRank } from "@/lib/guide";
import { earnedPiece, MAX_LOOKS, type AvatarPart, sanitizeAvatar, upgradeAvatar, subjectCountsSince, unownedParts, type AvatarConfig, type EarnCtx } from "@/lib/rewards/avatar";
import { loadShop } from "@/lib/rewards/shop-config-server";
import { chestPrize, chestState, chestTier } from "@/lib/rewards/daily";
import { RETIRED_AVATAR } from "@/lib/rewards/avatar-map";
import { sellable, sellValue } from "@/lib/rewards/sell";
import { randomUUID } from "node:crypto";
import { checkRun, playsLeft, recordRun, seasonGems, startWinter, winterOn, winterOver, winterWallet, type WinterPrefs } from "@/lib/rewards/winter";

/** Which avatar slot a Shop piece is for (pieces only fit their own slot). */
const partOf = (id: string): AvatarPart | undefined => { const i = itemById(id); return i?.kind === "avatar" ? i.part : undefined; };
import { giftGems, giftPieces, giftsWaiting } from "@/lib/rewards/gifts";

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
  prefs: RewardPrefs;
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
  // The slots and the preferences share one JSON column (no new column).
  let eq: Partial<Equipped> & { prefs?: Partial<RewardPrefs> } = {};
  try {
    eq = JSON.parse(r.equipped);
  } catch {}
  const { prefs, ...slots } = eq;
  return {
    startedAt: r.startedAt,
    spent: Number(r.spent),
    unlocked: list(r.unlocked),
    equipped: { ...DEFAULT_EQUIPPED, ...slots },
    prefs: { ...DEFAULT_PREFS, ...(prefs ?? {}) },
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

/** Students who left leagues or turned Rewards off. Everyone else is in by
 * default, including students who haven't opened Rewards yet (no row). Reads
 * two small columns, never the whole state. */
export async function leagueOptOuts(): Promise<Set<string>> {
  await ensure();
  const rows = await prisma.$queryRawUnsafe<{ userId: string; equipped: string }[]>(`SELECT "userId", "equipped" FROM "RewardState"`);
  const out = new Set<string>();
  for (const r of rows) {
    let prefs: Partial<RewardPrefs> = {};
    try {
      prefs = (JSON.parse(r.equipped) as { prefs?: Partial<RewardPrefs> }).prefs ?? {};
    } catch {}
    const p = { ...DEFAULT_PREFS, ...prefs };
    if (!p.enabled || p.leagueOut) out.add(r.userId);
  }
  return out;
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

async function save(userId: string, patch: Partial<Pick<StoredState, "unlocked" | "equipped" | "prefs" | "frozenDays" | "awarded" | "celebratedLevel">> & { spentDelta?: number; freezeDelta?: number }) {
  const cur = (await readState(userId))!;
  await prisma.$executeRawUnsafe(
    `UPDATE "RewardState" SET "spent" = ${ph(1)}, "unlocked" = ${ph(2)}, "equipped" = ${ph(3)}, "freezes" = ${ph(4)}, "frozenDays" = ${ph(5)}, "awarded" = ${ph(6)}, "celebratedLevel" = ${ph(7)}, "updatedAt" = ${ph(8)} WHERE "userId" = ${ph(9)}`,
    cur.spent + (patch.spentDelta ?? 0),
    JSON.stringify(patch.unlocked ?? cur.unlocked),
    JSON.stringify({ ...(patch.equipped ?? cur.equipped), prefs: patch.prefs ?? cur.prefs }),
    Math.max(0, Math.min(maxFreezesFor(patch.unlocked ?? cur.unlocked), cur.freezes + (patch.freezeDelta ?? 0))),
    JSON.stringify(patch.frozenDays ?? cur.frozenDays),
    JSON.stringify(patch.awarded ?? cur.awarded),
    Math.max(cur.celebratedLevel, patch.celebratedLevel ?? 0),
    new Date().toISOString(),
    userId
  );
}

/** Accepts focus minutes up to the daily cap. Students without a rewards row
 * get only the per-request cap (they have no XP to inflate). */
export async function allowFocus(userId: string, timezone: string, minutes: number): Promise<number> {
  const stored = await readState(userId);
  const day = DateTime.now().setZone(timezone || "UTC").toISODate() ?? new Date().toISOString().slice(0, 10);
  const { allowed, log } = capFocus(stored?.prefs.focusLog, day, minutes);
  if (stored && allowed > 0) {
    // Winter Break keeps its own copy (focusLog forgets after two weeks).
    const w = stored.prefs.winter;
    const winter = w && winterOn(day) ? { winter: { ...w, focus: { ...w.focus, [day]: (w.focus[day] ?? 0) + allowed } } } : {};
    await save(userId, { prefs: { ...stored.prefs, focusLog: log, ...winter } });
  }
  return allowed;
}

/** Recomputes earned XP from the database with the same engine the browser
 * uses, so a purchase never trusts a number sent from the client. */
export async function serverProgress(userId: string, timezone: string, stored: StoredState): Promise<Progress> {
  const [assignments, tasks] = await Promise.all([
    prisma.assignment.findMany({
      where: { userId, deletedAt: null, course: { isActive: true, archived: false } },
      select: { id: true, courseId: true, name: true, dueAt: true, completedAt: true, submittedAt: true, pointsPossible: true, excused: true, missingFlag: true, completedOverride: true, submissionStatus: true, submissionTypes: true },
    }),
    prisma.task.findMany({ where: { userId } }),
  ]);
  const ra = assignments.map((a) => {
    const types = JSON.parse(a.submissionTypes) as string[];
    const status = classifyAssignment({ dueAt: a.dueAt, submissionTypes: types, submissionStatus: a.submissionStatus, excused: a.excused, missingFlag: a.missingFlag, completedOverride: a.completedOverride }, timezone);
    return toRAssignment({ id: a.id, name: a.name, dueAt: a.dueAt?.toISOString() ?? null, status, completedAt: a.completedAt?.toISOString() ?? null, submittedAt: a.submittedAt?.toISOString() ?? null, pointsPossible: a.pointsPossible, excused: a.excused, submissionTypes: types, courseId: a.courseId });
  });
  const rt = tasks.map((t) => {
    const full = serializeTask(t);
    return toRTask({ id: t.id, title: t.title, createdAt: t.createdAt.toISOString(), completed: t.completed, completedAt: t.completedAt?.toISOString() ?? null, subtasks: full.subtasks, focusMinutes: t.focusMinutes });
  });
  const state: RState = { startedAt: stored.startedAt, awarded: stored.awarded, frozenDays: stored.frozenDays, boosts: stored.prefs.boosts ?? [], breaks: stored.prefs.breaks ?? [] };
  const p = computeProgress({ assignments: ra, tasks: rt, state, timezone, now: new Date(), seed: stored.startedAt });
  // Advent gem doors, and leftover canes once the season is over (Winter
  // Break accounts: the frozen carry, and canes only after Jan 4).
  p.bonus += seasonGems(p.events, p.eventQuests, p.today, stored.prefs.holiday, stored.prefs.winter);
  // Companion perks (the browser adds the same, see use-rewards).
  p.bonus += companionGems(p.events, { log: stored.prefs.petLog, equipped: stored.equipped.pet, adopted: stored.prefs.pets, earned: p.earned, today: p.today }).total;
  return p;
}

/** Awards and class-collection counts, for pieces you earn instead of buy. */
export async function serverEarn(userId: string, timezone: string, stored: StoredState, p?: Progress): Promise<EarnCtx> {
  const prog = p ?? (await serverProgress(userId, timezone, stored));
  const rows = await prisma.assignment.findMany({
    where: { userId, deletedAt: null, course: { isActive: true, archived: false } },
    select: { dueAt: true, completedAt: true, submittedAt: true, excused: true, missingFlag: true, completedOverride: true, submissionStatus: true, submissionTypes: true, course: { select: { name: true, courseCode: true } } },
  });
  const items = rows.map((a) => {
    const status = classifyAssignment({ dueAt: a.dueAt, submissionTypes: JSON.parse(a.submissionTypes) as string[], submissionStatus: a.submissionStatus, excused: a.excused, missingFlag: a.missingFlag, completedOverride: a.completedOverride }, timezone);
    return { course: `${a.course.name} ${a.course.courseCode ?? ""}`, done: status === "completed", at: (a.completedAt ?? a.submittedAt)?.toISOString() ?? null };
  });
  return { badges: new Set(prog.badges.filter((b) => b.earned).map((b) => b.id)), subjects: subjectCountsSince(items, stored.startedAt) };
}

/** How many students own an item. For limited pieces. */
export async function ownersOf(itemId: string): Promise<number> {
  await ensure();
  const rows = await prisma.$queryRawUnsafe<{ n: number | bigint }[]>(`SELECT COUNT(*) AS "n" FROM "RewardState" WHERE "unlocked" LIKE ${ph(1)}`, `%"${itemId}"%`);
  return Number(rows[0]?.n ?? 0);
}

/** Owners of every limited piece, for the shop's "12 of 20 left". */
export async function supplyLeft(items: ShopItem[]): Promise<Record<string, number>> {
  const out: Record<string, number> = {};
  for (const i of items) if (i.supply) out[i.id] = Math.max(0, i.supply - (await ownersOf(i.id)));
  return out;
}

export type Action =
  | { type: "start"; scene?: string | null }
  | { type: "buy"; id: string }
  | { type: "sell"; id: string }
  | { type: "bundle"; id: string }
  | { type: "wishlist"; ids: string[] }
  | { type: "gift"; id: string; to: string }
  | { type: "pass-buy" }
  | { type: "pass-claim"; tier: number; lane: "free" | "paid" }
  | { type: "showcase"; ids: string[] }
  | { type: "equip"; slot: Slot; id: string | null }
  | { type: "prefs"; prefs: Partial<Omit<RewardPrefs, "weeklyGrant">> }
  | { type: "use-freeze"; days: string[] }
  | { type: "celebrate"; level?: number; badges?: string[] }
  | { type: "holiday-buy"; id: string }
  | { type: "advent"; door: number }
  | { type: "winter-buy"; id: string }
  | { type: "winter-start" }
  | { type: "winter-finish"; id: string; score: number; caught: number; coal: number; maxCombo: number }
  | { type: "winter-seen"; toast?: boolean; banner?: boolean }
  | { type: "snow"; on: boolean }
  | { type: "break"; start: string | null; end: string | null }
  | { type: "avatar"; avatar: Partial<AvatarConfig>; pic?: boolean }
  | { type: "looks"; looks: { id: string; name: string; avatar: Partial<AvatarConfig> }[] }
  | { type: "chest" }
  | { type: "level-gift"; level: number; item?: string | null };

export async function applyAction(userId: string, timezone: string, action: Action, opts: { preview?: boolean; winter?: boolean } = {}): Promise<{ ok: true; state: StoredState; prize?: string } | { ok: false; error: string }> {
  await loadShop();
  if (action.type === "start") return { ok: true, state: (await readState(userId)) ?? (await startState(userId, action.scene ?? null)) };
  const stored = await readState(userId);
  if (!stored) return { ok: false, error: "Open Rewards first" };

  if (action.type === "buy") {
    const item = itemById(action.id);
    if (!item) return { ok: false, error: "That isn't for sale" };
    if (item.setReward) {
      // A set's own title: free once every piece is yours.
      const missing = setPieces(item.setReward).filter((i) => !stored.unlocked.includes(i.id));
      if (missing.length) return { ok: false, error: `Own every piece of the set first. ${missing.length} to go` };
      if (!stored.unlocked.includes(item.id)) await save(userId, { unlocked: [...stored.unlocked, item.id] });
      return { ok: true, state: (await readState(userId))! };
    }
    if (item.giftOnly) return { ok: false, error: "This one can only be given by Docket" };
    if (item.wb) return { ok: false, error: "This one is sold for candy canes in the Winter Break shop" };
    if (item.guideOnly) {
      // Guides claim these for free.
      const u = await prisma.user.findUnique({ where: { id: userId }, select: { workspaceEmoji: true } });
      const tier = guideTierFromJson(u?.workspaceEmoji);
      if (!tier) return { ok: false, error: "Only Docket Guides can claim this" };
      if (tierRank(tier) < tierRank(item.guideTier ?? "guide")) return { ok: false, error: "This one unlocks when you become a Docket Guide" };
      if (!stored.unlocked.includes(item.id)) await save(userId, { unlocked: [...stored.unlocked, item.id] });
      return { ok: true, state: (await readState(userId))! };
    }
    if (item.price <= 0) return { ok: false, error: "That isn't for sale" };
    const day = DateTime.now().setZone(timezone).toISODate()!;
    const u = await prisma.user.findUnique({ where: { id: userId }, select: { workspaceEmoji: true } });
    const tier = guideTierFromJson(u?.workspaceEmoji);
    const open = availability(item, day, { earlyHours: tier ? TIERS[tier].early : 0, guide: !!tier, userId });
    if (!open.ok) return { ok: false, error: open.reason === "Guides only" ? "Only Docket Guides can buy this one" : open.reason === "Not out yet" ? "That isn't out yet" : open.reason === "Gone for good" ? "That drop is over. It's gone for good" : open.reason === "Back next December" ? "That's back next December" : "That isn't in the Shop right now" };
    if (item.supply && stored.unlocked.includes(item.id)) return { ok: false, error: "You already own that" };
    if (item.supply && (await ownersOf(item.id)) >= item.supply) return { ok: false, error: "Sold out. Every one has been claimed" };
    if (stored.unlocked.includes(item.id) && item.kind !== "freeze") return { ok: false, error: "You already own that" };
    const p = await serverProgress(userId, timezone, stored);
    if (item.minLevel && p.level < item.minLevel) return { ok: false, error: `Reach level ${item.minLevel} first` };
    const cap = maxFreezesFor(stored.unlocked);
    if (item.kind === "freeze" && stored.freezes >= cap) return { ok: false, error: `You can hold ${cap} freezes` };
    // Mystery box: pick what it gives before paying, so it can't come up empty.
    let prize: string | null = null;
    if (item.kind === "mystery") {
      const pool = MYSTERY_POOL().filter((i) => !stored.unlocked.includes(i.id));
      const pick = pickWeighted(pool, MYSTERY_ODDS, Math.random(), Math.random());
      if (!pick) return { ok: false, error: "You already own everything a box can give" };
      prize = pick.id;
    }
    const price = priceFor(item, day, userId);
    // Atomic: only spends if the balance covers it, so two quick taps can't both pass.
    const spentAfter = stored.spent + price;
    if (spentAfter > p.earned + p.bonus) return { ok: false, error: "Not enough gems yet" };
    if (item.kind === "boost" && (stored.prefs.boosts ?? []).some((b) => Date.parse(b.end) > Date.now())) return { ok: false, error: "A Gem Rush is already running" };
    const changed = await prisma.$executeRawUnsafe(`UPDATE "RewardState" SET "spent" = "spent" + ${ph(1)}, "updatedAt" = ${ph(2)} WHERE "userId" = ${ph(3)} AND "spent" = ${ph(4)}`, price, new Date().toISOString(), userId, stored.spent);
    if (!changed) return { ok: false, error: "Try again" };
    if (item.kind === "freeze") await save(userId, { freezeDelta: Math.min(item.qty ?? 1, cap - stored.freezes) });
    else if (item.kind === "boost") {
      const start = new Date();
      const boosts = [...(stored.prefs.boosts ?? []), { start: start.toISOString(), end: new Date(start.getTime() + (item.hours ?? 2) * 3_600_000).toISOString() }].slice(-30);
      await save(userId, { prefs: { ...stored.prefs, boosts } });
    } else if (item.kind === "pet") await save(userId, { unlocked: [...stored.unlocked, item.id], prefs: { ...stored.prefs, pets: { ...(stored.prefs.pets ?? {}), [item.id]: p.earned } } });
    else if (prize) await save(userId, { unlocked: [...stored.unlocked, prize] });
    else if (item.supply) {
      // Numbered: you're the next one to own it. Over the supply (two buys
      // at the same moment), the gems go back.
      const n = await ownersOf(item.id);
      if (n >= item.supply) {
        await save(userId, { spentDelta: -price });
        return { ok: false, error: "Sold out. Every one has been claimed" };
      }
      await save(userId, { unlocked: [...stored.unlocked, item.id], prefs: { ...stored.prefs, editions: { ...(stored.prefs.editions ?? {}), [item.id]: n + 1 } } });
    } else await save(userId, { unlocked: [...stored.unlocked, item.id] });
    if (sellable(item)) {
      const cur = (await readState(userId))!;
      await save(userId, { prefs: { ...cur.prefs, bought: { ...(cur.prefs.bought ?? {}), [item.id]: new Date().toISOString() } } });
    }
    return { ok: true, state: (await readState(userId))!, ...(prize ? { prize } : {}) };
  }

  if (action.type === "sell") {
    // Sell a piece back for part of its price (lib/rewards/sell.ts). One
    // write, and only if nothing changed since it was read, so a double tap
    // can't pay twice.
    const item = itemById(action.id);
    if (!item || !stored.unlocked.includes(item.id)) return { ok: false, error: "You don't own that" };
    if (!sellable(item)) return { ok: false, error: "That one can't be sold" };
    if (stored.prefs.avatar && Object.values(upgradeAvatar(stored.prefs.avatar)).includes(item.id)) return { ok: false, error: "It's part of your look. Swap it out in Edit look first" };
    const gems = sellValue(item, stored.prefs.bought?.[item.id]);
    const equipped = Object.fromEntries(Object.entries(stored.equipped).map(([k, v]) => [k, v === item.id ? null : v])) as Equipped;
    const bought = { ...(stored.prefs.bought ?? {}) };
    delete bought[item.id];
    const prefs = { ...stored.prefs, bought, wishlist: stored.prefs.wishlist?.filter((x) => x !== item.id) };
    const changed = await prisma.$executeRawUnsafe(
      `UPDATE "RewardState" SET "spent" = "spent" - ${ph(1)}, "unlocked" = ${ph(2)}, "equipped" = ${ph(3)}, "updatedAt" = ${ph(4)} WHERE "userId" = ${ph(5)} AND "spent" = ${ph(6)}`,
      gems,
      JSON.stringify(stored.unlocked.filter((x) => x !== item.id)),
      JSON.stringify({ ...equipped, prefs }),
      new Date().toISOString(),
      userId,
      stored.spent
    );
    if (!changed) return { ok: false, error: "Try again" };
    return { ok: true, state: (await readState(userId))! };
  }

  if (action.type === "level-gift") {
    // Rewards 3: a level's gift, gems or a piece. Each level pays once.
    const claimed = stored.prefs.gifts ?? [];
    if (claimed.includes(action.level)) return { ok: false, error: "You already opened that gift" };
    const p = await serverProgress(userId, timezone, stored);
    if (!giftsWaiting(p.events, p.level, claimed).includes(action.level)) return { ok: false, error: "That gift isn't ready yet" };
    const gifts = [...claimed, action.level].slice(-200);
    if (action.item) {
      const item = giftPieces(userId, action.level, stored.unlocked).find((i) => i.id === action.item);
      if (!item) return { ok: false, error: "That piece isn't in this gift" };
      const pets = item.kind === "pet" ? { pets: { ...(stored.prefs.pets ?? {}), [item.id]: p.earned } } : {};
      await save(userId, { unlocked: [...stored.unlocked, item.id], prefs: { ...stored.prefs, ...pets, gifts } });
      return { ok: true, state: (await readState(userId))!, prize: item.id };
    }
    await save(userId, { spentDelta: -giftGems(action.level), prefs: { ...stored.prefs, gifts } });
    return { ok: true, state: (await readState(userId))! };
  }

  if (action.type === "bundle") {
    const day = DateTime.now().setZone(timezone).toISODate()!;
    const set = featuredSet(day);
    if (action.id !== set.id) return { ok: false, error: "That set isn't the bundle this week" };
    const p = await serverProgress(userId, timezone, stored);
    if (p.level < BUNDLE_LEVEL) return { ok: false, error: `Bundles open at level ${BUNDLE_LEVEL}` };
    const { price, pieces } = bundlePrice(set.id, stored.unlocked);
    if (!pieces.length) return { ok: false, error: "You already own the whole set" };
    if (stored.spent + price > p.earned + p.bonus) return { ok: false, error: "Not enough gems yet" };
    const changed = await prisma.$executeRawUnsafe(`UPDATE "RewardState" SET "spent" = "spent" + ${ph(1)}, "updatedAt" = ${ph(2)} WHERE "userId" = ${ph(3)} AND "spent" = ${ph(4)}`, price, new Date().toISOString(), userId, stored.spent);
    if (!changed) return { ok: false, error: "Try again" };
    await save(userId, { unlocked: [...new Set([...stored.unlocked, ...pieces.map((i) => i.id)])] });
    return { ok: true, state: (await readState(userId))! };
  }

  if (action.type === "gift") {
    // Buy a piece for someone else. Full price, regular shop pieces only.
    const item = itemById(action.id);
    if (!item || item.price <= 0 || item.drop || item.supply || item.pass || item.guideOnly || item.giftOnly || item.referral || item.badge || ["freeze", "perk", "mystery", "boost"].includes(item.kind)) return { ok: false, error: "That one can't be gifted" };
    if (action.to === userId) return { ok: false, error: "That's you" };
    const to = await prisma.user.findUnique({ where: { id: action.to }, select: { isActive: true, passwordHash: true } });
    if (!to?.isActive || to.passwordHash.startsWith("workspace:")) return { ok: false, error: "Can't send to that account" };
    const theirs = await ensureState(action.to);
    if (theirs.unlocked.includes(item.id)) return { ok: false, error: "They already have it" };
    const day = DateTime.now().setZone(timezone).toISODate()!;
    if (!availability(item, day).ok) return { ok: false, error: "That one isn't in the shop this week" };
    const p = await serverProgress(userId, timezone, stored);
    if (stored.spent + item.price > p.earned + p.bonus) return { ok: false, error: "Not enough gems yet" };
    const changed = await prisma.$executeRawUnsafe(`UPDATE "RewardState" SET "spent" = "spent" + ${ph(1)}, "updatedAt" = ${ph(2)} WHERE "userId" = ${ph(3)} AND "spent" = ${ph(4)}`, item.price, new Date().toISOString(), userId, stored.spent);
    if (!changed) return { ok: false, error: "Try again" };
    await grantItem(action.to, item.id);
    const me = await prisma.user.findUnique({ where: { id: userId }, select: { name: true } });
    const from = displayName(me?.name ?? null);
    await prisma.adminNotification.create({ data: { userId: action.to, batchId: `gift-item:${userId}:${item.id}:${action.to}`, title: `${from} sent you a gift`, body: `${item.name} is in your collection now.` } });
    const { hasPush, sendPush } = await import("@/lib/push");
    if (await hasPush(action.to)) await sendPush(action.to, { title: `A gift from ${from}`, body: `${item.name} is in your collection`, url: "/rewards?tab=locker", tag: `gift-item-${userId}` });
    return { ok: true, state: (await readState(userId))! };
  }

  if (action.type === "pass-buy") {
    const day = DateTime.now().setZone(timezone).toISODate()!;
    if (!seasonLive(day)) return { ok: false, error: "There's no pass running right now" };
    const cur = stored.prefs.pass?.season === SEASON.id ? stored.prefs.pass : { season: SEASON.id, premium: false, free: [], paid: [] };
    if (cur.premium) return { ok: false, error: "You already have the premium pass" };
    const p = await serverProgress(userId, timezone, stored);
    if (stored.spent + SEASON.price > p.earned + p.bonus) return { ok: false, error: "Not enough gems yet" };
    const changed = await prisma.$executeRawUnsafe(`UPDATE "RewardState" SET "spent" = "spent" + ${ph(1)}, "updatedAt" = ${ph(2)} WHERE "userId" = ${ph(3)} AND "spent" = ${ph(4)}`, SEASON.price, new Date().toISOString(), userId, stored.spent);
    if (!changed) return { ok: false, error: "Try again" };
    const fresh = (await readState(userId))!;
    await save(userId, { prefs: { ...fresh.prefs, pass: { ...cur, premium: true } } });
    return { ok: true, state: (await readState(userId))! };
  }

  if (action.type === "pass-claim") {
    const t = SEASON.tiers.find((x) => x.n === action.tier);
    if (!t) return { ok: false, error: "No such tier" };
    const reward = action.lane === "paid" ? t.paid : t.free;
    if (!reward) return { ok: false, error: "Nothing on that tier" };
    const cur = stored.prefs.pass?.season === SEASON.id ? stored.prefs.pass : { season: SEASON.id, premium: false, free: [], paid: [] };
    if (action.lane === "paid" && !cur.premium) return { ok: false, error: "That's on the premium lane" };
    if ((action.lane === "paid" ? cur.paid : cur.free).includes(t.n)) return { ok: false, error: "Already claimed" };
    const u = await prisma.user.findUnique({ where: { id: userId }, select: { workspaceEmoji: true } });
    const p = await serverProgress(userId, timezone, stored);
    const st = passState(p.events, guideTierFromJson(u?.workspaceEmoji));
    if (st.tier < t.n) return { ok: false, error: "You haven't reached that tier yet" };
    const next = { ...cur, [action.lane]: [...(action.lane === "paid" ? cur.paid : cur.free), t.n] };
    const unlocked = reward.item && !stored.unlocked.includes(reward.item) ? [...stored.unlocked, reward.item] : stored.unlocked;
    const pets = reward.item && itemById(reward.item)?.kind === "pet" ? { ...(stored.prefs.pets ?? {}), [reward.item]: p.earned } : stored.prefs.pets;
    await save(userId, { unlocked, prefs: { ...stored.prefs, pass: next, pets }, spentDelta: -(reward.gems ?? 0), freezeDelta: reward.freezes ?? 0 });
    return { ok: true, state: (await readState(userId))! };
  }

  if (action.type === "showcase") {
    const p = await serverProgress(userId, timezone, stored);
    const earned = new Set(p.badges.filter((b) => b.earned).map((b) => b.id));
    await save(userId, { prefs: { ...stored.prefs, showcase: [...new Set(action.ids)].filter((id) => earned.has(id)).slice(0, 3) } });
    return { ok: true, state: (await readState(userId))! };
  }

  if (action.type === "wishlist") {
    const ids = [...new Set(action.ids)].filter((id) => itemById(id)).slice(0, 12);
    await save(userId, { prefs: { ...stored.prefs, wishlist: ids } });
    return { ok: true, state: (await readState(userId))! };
  }

  if (action.type === "equip") {
    const id = action.id;
    if (id) {
      const item = itemById(id);
      const kindOk = item && SLOT_KIND[action.slot] === item.kind;
      if (!item || !kindOk) return { ok: false, error: "Can't equip that there" };
      // Award pieces (titles, and anything the admin set to be earned) are
      // yours once the award is.
      if (item.badge && item.price === 0 && !stored.unlocked.includes(id)) {
        const p = await serverProgress(userId, timezone, stored);
        if (!p.badges.find((b) => b.id === item.badge)?.earned) return { ok: false, error: "Earn the award first" };
      } else if (!stored.unlocked.includes(id)) return { ok: false, error: "Unlock it first" };
    }
    if (action.slot === "pet") {
      // Perks pay only while a companion is out, so every change is logged.
      const petLog = logPet(stored.prefs.petLog, stored.equipped.pet, id, new Date().toISOString());
      const fresh = !!id && stored.prefs.pets?.[id] === undefined;
      const p = fresh ? await serverProgress(userId, timezone, stored) : null;
      const pets = fresh && id && p ? { ...(stored.prefs.pets ?? {}), [id]: p.earned } : stored.prefs.pets;
      await save(userId, { equipped: { ...stored.equipped, pet: id }, prefs: { ...stored.prefs, pets, petLog } });
      return { ok: true, state: (await readState(userId))! };
    }
    await save(userId, { equipped: { ...stored.equipped, [action.slot]: id } });
    return { ok: true, state: (await readState(userId))! };
  }

  if (action.type === "break") {
    // One break at a time (past ones are kept so old streaks stay right).
    const past = (stored.prefs.breaks ?? []).filter((b) => b.end < DateTime.now().setZone(timezone).toISODate()!);
    if (!action.start || !action.end) {
      await save(userId, { prefs: { ...stored.prefs, breaks: past } });
      return { ok: true, state: (await readState(userId))! };
    }
    const days = DateTime.fromISO(action.end).diff(DateTime.fromISO(action.start), "days").days;
    if (!(days >= 0) || days > 31) return { ok: false, error: "A break can be up to a month" };
    await save(userId, { prefs: { ...stored.prefs, breaks: [...past, { start: action.start, end: action.end }].slice(-12) } });
    return { ok: true, state: (await readState(userId))! };
  }

  if (action.type === "avatar") {
    // Only pieces you own: bought, free, or earned by an award or a class collection.
    const earn = await serverEarn(userId, timezone, stored);
    const owns = (id: string) => stored.unlocked.includes(id) || (() => { const i = itemById(id); return !!i && i.kind === "avatar" && earnedPiece(i, earn); })();
    const missing = unownedParts(action.avatar, owns);
    if (missing.length) return { ok: false, error: `Get ${itemById(missing[0])?.name ?? "that piece"} first` };
    await save(userId, { prefs: { ...stored.prefs, avatar: sanitizeAvatar(action.avatar, owns, partOf), ...(action.pic === undefined ? {} : { avatarPic: action.pic }) } });
    return { ok: true, state: (await readState(userId))! };
  }

  if (action.type === "looks") {
    // Saved looks: up to six, each only with pieces you own (anything else
    // goes back to a free part, the same as your avatar).
    const earn = await serverEarn(userId, timezone, stored);
    const owns = (id: string) => stored.unlocked.includes(id) || (() => { const i = itemById(id); return !!i && i.kind === "avatar" && earnedPiece(i, earn); })();
    const looks = action.looks.slice(0, MAX_LOOKS).map((l) => ({ id: l.id.slice(0, 20), name: l.name.replace(/\s+/g, " ").trim().slice(0, 24) || "Look", avatar: sanitizeAvatar(l.avatar, owns, partOf) }));
    await save(userId, { prefs: { ...stored.prefs, looks } });
    return { ok: true, state: (await readState(userId))! };
  }

  if (action.type === "chest") {
    const p = await serverProgress(userId, timezone, stored);
    const st = chestState(p.todayDone, p.today, stored.prefs.chest);
    if (st === "opened") return { ok: false, error: "You opened today's chest. A new one comes tomorrow" };
    if (st === "locked") return { ok: false, error: "Finish one thing today to open it" };
    const tier = chestTier(p.streak);
    const pool = SHOP.filter((i) => i.kind === "avatar" && i.price > 0 && i.price <= 300 && !stored.unlocked.includes(i.id)).map((i) => i.id);
    const prize = chestPrize(userId, p.today, tier, pool);
    // Only writes if nobody opened it in between (two taps, two tabs).
    const raw = await prisma.$queryRawUnsafe<{ equipped: string }[]>(`SELECT "equipped" FROM "RewardState" WHERE "userId" = ${ph(1)}`, userId);
    const before = raw[0]?.equipped ?? "";
    const unlocked = prize.item ? [...stored.unlocked, prize.item] : stored.unlocked;
    const prefs = { ...stored.prefs, chest: { day: p.today, gems: prize.gems, item: prize.item, tier } };
    const changed = await prisma.$executeRawUnsafe(
      `UPDATE "RewardState" SET "spent" = "spent" - ${ph(1)}, "unlocked" = ${ph(2)}, "equipped" = ${ph(3)}, "updatedAt" = ${ph(4)} WHERE "userId" = ${ph(5)} AND "equipped" = ${ph(6)}`,
      prize.gems,
      JSON.stringify(unlocked),
      JSON.stringify({ ...stored.equipped, prefs }),
      new Date().toISOString(),
      userId,
      before
    );
    if (!changed) return { ok: false, error: "Try again" };
    return { ok: true, state: (await readState(userId))!, ...(prize.item ? { prize: prize.item } : {}) };
  }

  if (action.type === "snow") {
    await save(userId, { prefs: { ...stored.prefs, snow: action.on } });
    return { ok: true, state: (await readState(userId))! };
  }

  if (action.type === "winter-buy" || action.type === "winter-start" || action.type === "winter-finish" || action.type === "winter-seen") {
    const w = stored.prefs.winter;
    if (!w) return { ok: false, error: "Winter Break isn't on for you yet" };
    const put = (next: WinterPrefs, extra: Partial<Pick<StoredState, "unlocked">> = {}) => save(userId, { ...extra, prefs: { ...stored.prefs, winter: next } });
    if (action.type === "winter-seen") {
      await put({ ...w, ...(action.toast ? { toasted: true } : {}), ...(action.banner ? { bannerHidden: true } : {}) });
      return { ok: true, state: (await readState(userId))! };
    }
    if (!opts.winter) return { ok: false, error: "Winter Break isn't on for you yet" };
    if (action.type === "winter-finish") {
      const run = w.game.pending;
      if (!run || run.id !== action.id) return { ok: false, error: "That run already ended" };
      const day = DateTime.now().setZone(timezone || "UTC").toISODate()!;
      const problem = checkRun(action, run.at, new Date());
      if (problem) {
        await put({ ...w, game: { ...w.game, pending: null } });
        return { ok: false, error: problem };
      }
      await put({ ...w, game: recordRun(w.game, day, action.score).game });
      return { ok: true, state: (await readState(userId))! };
    }
    const p = await serverProgress(userId, timezone, stored);
    if (!winterOn(p.today)) return { ok: false, error: winterOver(p.today) ? "Winter Break ended on January 4" : "Winter Break hasn't started" };
    if (action.type === "winter-start") {
      const game = w.game.day === p.today ? w.game : { ...w.game, day: p.today, used: 0 };
      if (playsLeft(game, p.today, p.todayDone) <= 0) return { ok: false, error: "No plays left today. Finish 2 things for another" };
      // The play counts when it starts, so quitting halfway can't farm a retry.
      await put({ ...w, game: { ...game, used: game.used + 1, pending: { id: randomUUID(), at: new Date().toISOString() } } });
      return { ok: true, state: (await readState(userId))! };
    }
    const item = winterItem(action.id);
    if (!item?.wb) return { ok: false, error: "That isn't in the Winter Break shop" };
    if (stored.unlocked.includes(item.id)) return { ok: false, error: "You already own that" };
    const wallet = winterWallet(p.events, p.eventQuests, p.today, w, stored.prefs.holiday);
    if (wallet.balance < item.wb) return { ok: false, error: "Not enough candy canes yet" };
    await put({ ...w, spent: w.spent + item.wb }, { unlocked: [...stored.unlocked, item.id] });
    return { ok: true, state: (await readState(userId))! };
  }

  if (action.type === "holiday-buy" && stored.prefs.winter) return { ok: false, error: "Holiday pieces are sold for gems in the Shop now" };
  if (action.type === "holiday-buy" || action.type === "advent") {
    const p = await serverProgress(userId, timezone, stored);
    if (!holidayOn(p.today, opts.preview)) return { ok: false, error: "The holidays aren't on right now" };
    // A preview can look around before Dec 1 but not claim or buy.
    if (p.today < HOLIDAY.starts) return { ok: false, error: action.type === "advent" ? "Doors open on December 1" : "The Winter Market opens on December 1" };
    // Start from a fresh season if this account hasn't yet; every write
    // from here on marks it live so it's never cleared again.
    const h = { ...(seasonFresh(stored.prefs.holiday, p.today) ?? stored.prefs.holiday ?? EMPTY_HOLIDAY), live: true };
    if (action.type === "advent") {
      const door = adventDoors(p.today, new Set(p.activeDays), h.advent, opts.preview).find((d) => d.n === action.door);
      if (!door || door.state === "claimed") return { ok: false, error: "Already opened" };
      if (door.state === "locked") return { ok: false, error: "That door isn't ready yet" };
      if (door.state !== "ready") return { ok: false, error: door.state === "today" ? "Finish something today to open it" : "That door stayed shut" };
      const reward = ADVENT[action.door];
      const unlocked = reward.item && !stored.unlocked.includes(reward.item) ? [...stored.unlocked, reward.item] : stored.unlocked;
      await save(userId, { unlocked, prefs: { ...stored.prefs, holiday: { ...h, advent: [...h.advent, action.door] } } });
      return { ok: true, state: (await readState(userId))! };
    }
    const item = itemById(action.id);
    if (!item?.holiday || !item.canes) return { ok: false, error: "That isn't in the Winter Market" };
    if (stored.unlocked.includes(item.id)) return { ok: false, error: "You already own that" };
    const wallet = canes(p.events, p.today, h, opts.preview);
    if (wallet.balance < item.canes) return { ok: false, error: "Not enough candy canes yet" };
    const prefs = { ...stored.prefs, holiday: { ...h, spent: h.spent + item.canes }, ...(item.kind === "pet" ? { pets: { ...(stored.prefs.pets ?? {}), [item.id]: p.earned } } : {}) };
    await save(userId, { unlocked: [...stored.unlocked, item.id], prefs });
    return { ok: true, state: (await readState(userId))! };
  }

  if (action.type === "prefs") {
    await save(userId, { prefs: { ...stored.prefs, ...action.prefs } });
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

/** Avatar pieces the current art can't draw (see RETIRED_AVATAR): their
 * owners get the gems back, once. Writes only if the row is unchanged since
 * it was read, so two tabs can't both refund. */
export async function refundRetired(userId: string, stored: StoredState): Promise<StoredState> {
  const done = new Set(stored.prefs.refunded ?? []);
  const due = [...new Set(stored.unlocked)].filter((id) => RETIRED_AVATAR[id] !== undefined && !done.has(id));
  if (!due.length) return stored;
  const gems = due.reduce((n, id) => n + RETIRED_AVATAR[id], 0);
  const raw = await prisma.$queryRawUnsafe<{ equipped: string }[]>(`SELECT "equipped" FROM "RewardState" WHERE "userId" = ${ph(1)}`, userId);
  const before = raw[0]?.equipped;
  if (before === undefined) return stored;
  const prefs = { ...stored.prefs, refunded: [...done, ...due] };
  const changed = await prisma.$executeRawUnsafe(
    `UPDATE "RewardState" SET "spent" = "spent" - ${ph(1)}, "equipped" = ${ph(2)}, "updatedAt" = ${ph(3)} WHERE "userId" = ${ph(4)} AND "equipped" = ${ph(5)}`,
    gems,
    JSON.stringify({ ...stored.equipped, prefs }),
    new Date().toISOString(),
    userId,
    before
  );
  if (!changed) return stored;
  await prisma.adminNotification.create({ data: { userId, batchId: `refund-avatar:${userId}:${due.length}:${done.size}`, title: `${gems} gems back`, body: "Characters have all-new art, and a few pieces you owned aren't part of it. You got back what they cost, and your saved look switched to the closest free style." } }).catch(() => {});
  return (await readState(userId)) ?? stored;
}

/** The "Weekly freeze" upgrade: one free streak freeze each Monday. */
export async function grantWeekly(userId: string, stored: StoredState): Promise<StoredState> {
  // The holiday season starts fresh for everyone (see seasonFresh).
  const today = DateTime.utc().toISODate()!;
  const fresh = seasonFresh(stored.prefs.holiday, today);
  if (fresh && stored.prefs.holiday) {
    await save(userId, { prefs: { ...stored.prefs, holiday: fresh } });
    stored = (await readState(userId))!;
  }
  if (!stored.unlocked.includes("perk-weekly")) return stored;
  const week = DateTime.utc().startOf("week").toISODate()!;
  if (stored.prefs.weeklyGrant === week) return stored;
  await save(userId, { prefs: { ...stored.prefs, weeklyGrant: week }, freezeDelta: 1 });
  return (await readState(userId))!;
}

/* ---------------------------------------------------------------- gifts
   Admin and Guide powers that add to a student's Rewards. Gems are the XP
   balance (earned minus spent), so a gift lowers "spent" (it may go below
   zero). Level is based on earned XP, so gifts never change anyone's level
   or league standing. */

async function ensureState(userId: string): Promise<StoredState> {
  return (await readState(userId)) ?? (await startState(userId, null));
}

/** Takes gems from someone's own balance (gem gifts). Checks the balance on
 * the server and only spends if nothing else spent in the meantime. */
export async function spendGems(userId: string, timezone: string, gems: number): Promise<string | null> {
  const stored = await readState(userId);
  if (!stored) return "Open Rewards first";
  const p = await serverProgress(userId, timezone, stored);
  if (stored.spent + gems > p.earned + p.bonus) return "You don't have that many gems";
  const changed = await prisma.$executeRawUnsafe(`UPDATE "RewardState" SET "spent" = "spent" + ${ph(1)}, "updatedAt" = ${ph(2)} WHERE "userId" = ${ph(3)} AND "spent" = ${ph(4)}`, gems, new Date().toISOString(), userId, stored.spent);
  return changed ? null : "Try again";
}

export async function grantGems(userId: string, gems: number): Promise<void> {
  await ensureState(userId);
  await save(userId, { spentDelta: -Math.round(gems) });
}

export async function grantItem(userId: string, itemId: string): Promise<boolean> {
  const item = itemById(itemId);
  if (!item) return false;
  const s = await ensureState(userId);
  if (item.kind === "freeze") {
    await save(userId, { freezeDelta: Math.max(0, Math.min(item.qty ?? 1, maxFreezesFor(s.unlocked) - s.freezes)) });
    return true;
  }
  if (s.unlocked.includes(itemId)) return true;
  await save(userId, { unlocked: [...s.unlocked, itemId] });
  return true;
}

/** Notes a global top three finish on their profile (once per week). */
export async function recordGlobalWin(userId: string, week: string, rank: number): Promise<void> {
  const s = await ensureState(userId);
  const wins = (s.prefs.globalWins ?? []).filter((w) => w.week !== week);
  await save(userId, { prefs: { ...s.prefs, globalWins: [...wins, { week, rank }].sort((a, b) => a.week.localeCompare(b.week)).slice(-12) } });
}

/** Holiday candy canes from Docket (holiday invites). */
export async function grantCanes(userId: string, n: number): Promise<void> {
  const s = await ensureState(userId);
  const h = s.prefs.holiday ?? EMPTY_HOLIDAY;
  await save(userId, { prefs: { ...s.prefs, holiday: { ...h, extra: h.extra + Math.round(n) } } });
}

/** Returns how many actually fit. */
export async function grantFreezes(userId: string, n: number): Promise<number> {
  const s = await ensureState(userId);
  // Up to their freeze limit, like buying them.
  const room = Math.max(0, maxFreezesFor(s.unlocked) - s.freezes);
  const add = Math.min(Math.max(0, Math.round(n)), room);
  await save(userId, { freezeDelta: add });
  return add;
}

/** Winter Break reaching an account: freezes what its old holiday canes were
 * worth as gems and starts the cane wallet (once, while the event is on). */
export async function ensureWinter(userId: string, timezone: string, stored: StoredState): Promise<StoredState> {
  if (stored.prefs.winter) return stored;
  const day = DateTime.now().setZone(timezone || "UTC").toISODate()!;
  if (!winterOn(day)) return stored;
  const p = await serverProgress(userId, timezone, stored);
  await save(userId, { prefs: { ...stored.prefs, winter: startWinter(p.events, p.today, stored.prefs.holiday) } });
  return (await readState(userId)) ?? stored;
}

/** Friends' best Gift Rush score this week (and yours), best first. */
export async function giftRushBoard(userId: string, week: string, friendIds: string[]): Promise<{ id: string; name: string; score: number; me: boolean }[]> {
  const ids = [userId, ...friendIds.filter((f) => f !== userId)].slice(0, 60);
  const [states, users] = await Promise.all([Promise.all(ids.map((id) => readState(id).catch(() => null))), prisma.user.findMany({ where: { id: { in: ids } }, select: { id: true, name: true } })]);
  const names = new Map(users.map((u) => [u.id, displayName(u.name)]));
  return ids
    .map((id, i) => {
      const g = states[i]?.prefs.winter?.game;
      return { id, name: id === userId ? "You" : (names.get(id) ?? "Friend"), score: g && g.week === week ? g.weekBest : 0, me: id === userId };
    })
    .filter((r) => r.me || r.score > 0)
    .sort((a, b) => b.score - a.score);
}
