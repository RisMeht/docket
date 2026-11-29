/*
 * Companions grow with the XP you earn after adopting them, and their mood
 * follows your streak. Pure, so the Summary, Collection and League all agree.
 */

import { PETS, type Species } from "@/lib/rewards/catalog";
import type { XpEvent } from "@/lib/rewards/engine";
import { DateTime } from "luxon";

export type Stage = "egg" | "baby" | "kid" | "grown";
export type Mood = "happy" | "sleepy" | "sad";

export const STAGES: { stage: Stage; at: number; name: string }[] = [
  { stage: "egg", at: 0, name: "Egg" },
  { stage: "baby", at: 100, name: "Hatchling" },
  { stage: "kid", at: 600, name: "Growing" },
  { stage: "grown", at: 1800, name: "Grown" },
];

export function stageFor(xpSince: number): { stage: Stage; name: string; next: { at: number; name: string } | null; into: number } {
  let i = 0;
  while (i + 1 < STAGES.length && xpSince >= STAGES[i + 1].at) i++;
  const cur = STAGES[i];
  const next = STAGES[i + 1] ?? null;
  return { stage: cur.stage, name: cur.name, next: next ? { at: next.at, name: next.name } : null, into: next ? (xpSince - cur.at) / (next.at - cur.at) : 1 };
}

export function moodFor(streak: number, atRisk: boolean): Mood {
  if (streak === 0) return "sad";
  return atRisk ? "sleepy" : "happy";
}

export const MOOD_LINE: Record<Mood, string> = {
  happy: "Happy. Your streak is going.",
  sleepy: "Sleepy. Finish one thing today to wake them up.",
  sad: "Missing you. Finish something to cheer them up.",
};

/* ------------------------------------------------------------- perks
   Every companion pays a real perk while it's out with you: extra gems,
   on top of what the work already earns. Like Gem Rush they're a bonus
   (spendable, never level or league XP). The perk wakes up when the egg
   hatches and gets stronger as the companion grows. Pure, so the browser
   and the server (serverProgress) agree on every gem. */


export interface PerkDef {
  /** The perk's name, like "Night owl". */
  name: string;
  /** One line per stage (Hatchling, Growing, Grown). */
  lines: [string, string, string];
  /** A short label for chips and tiles. */
  short: [string, string, string];
  /** Most gems this perk can pay in one day. */
  cap: number;
}

export const PERKS: Record<Species, PerkDef> = {
  sprout: {
    name: "Green thumb",
    lines: ["+1 gem for everything you finish", "+2 gems for everything you finish", "+3 gems for everything you finish"],
    short: ["+1 per thing", "+2 per thing", "+3 per thing"],
    cap: 15,
  },
  mochi: {
    name: "Warm start",
    lines: ["+5 gems for the first thing you finish each day", "+8 gems for the first thing you finish each day", "+12 gems for the first thing you finish each day"],
    short: ["+5 first thing", "+8 first thing", "+12 first thing"],
    cap: 12,
  },
  owl: {
    name: "Night owl",
    lines: ["+20% gems on work you finish after 6 PM", "+35% gems on work you finish after 6 PM", "+50% gems on work you finish after 6 PM"],
    short: ["+20% after 6 PM", "+35% after 6 PM", "+50% after 6 PM"],
    cap: 40,
  },
  fox: {
    name: "Quick paws",
    lines: ["+25% gems on assignments turned in a day or more early", "+40% gems on assignments turned in a day or more early", "+60% gems on assignments turned in a day or more early"],
    short: ["+25% early work", "+40% early work", "+60% early work"],
    cap: 50,
  },
  dragon: {
    name: "Treasure hoard",
    lines: ["+10% gems on everything you finish", "+15% gems on everything you finish", "+20% gems on everything you finish"],
    short: ["+10% everything", "+15% everything", "+20% everything"],
    cap: 60,
  },
};

const FLAT: Partial<Record<Species, [number, number, number]>> = { sprout: [1, 2, 3], mochi: [5, 8, 12] };
const SHARE: Partial<Record<Species, [number, number, number]>> = { owl: [0.2, 0.35, 0.5], fox: [0.25, 0.4, 0.6], dragon: [0.1, 0.15, 0.2] };

/** 0 while an egg, then 1, 2, 3 as it grows. */
export function perkLevel(stage: Stage): 0 | 1 | 2 | 3 {
  return stage === "egg" ? 0 : stage === "baby" ? 1 : stage === "kid" ? 2 : 3;
}

export function perkFor(id: string): PerkDef | null {
  const p = PETS[id];
  return p ? PERKS[p.species] : null;
}

/** "Night owl: +35% gems on work you finish after 6 PM", or what it does once it hatches. */
export function perkLine(id: string, stage: Stage): string {
  const perk = perkFor(id);
  if (!perk) return "";
  const lvl = perkLevel(stage);
  return lvl === 0 ? `Hatches into ${perk.name}: ${lowerFirst(perk.lines[0])}` : perk.lines[lvl - 1];
}
const lowerFirst = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

/** Owl hours: 6 PM to 4 AM. */
export const nightHour = (h: number) => h >= 18 || h < 4;

/** When perks began, for a companion that was already out before Nov 29. */
export const PERKS_FROM = "2026-11-29T08:00:00Z";

/** Who was out with you and when: each entry lasts until the next one. */
export type PetLog = { id: string | null; at: string }[];

export function petWindows(log: PetLog | undefined, equipped: string | null): { id: string; from: number; to: number }[] {
  const list = log?.length ? [...log].sort((a, b) => (a.at < b.at ? -1 : 1)) : equipped ? [{ id: equipped, at: PERKS_FROM }] : [];
  const out: { id: string; from: number; to: number }[] = [];
  list.forEach((e, i) => {
    if (!e.id) return;
    const from = Math.max(Date.parse(e.at), Date.parse(PERKS_FROM));
    const to = i + 1 < list.length ? Date.parse(list[i + 1].at) : Infinity;
    if (to > from) out.push({ id: e.id, from, to });
  });
  return out;
}

/** Appends a change of companion to the log (keeps the last 40). Before the
 * first change, the companion already out counts from PERKS_FROM. */
export function logPet(log: PetLog | undefined, before: string | null, id: string | null, at: string): PetLog {
  const base: PetLog = log?.length ? log : before ? [{ id: before, at: PERKS_FROM }] : [];
  if (base.length && base[base.length - 1].id === id) return base;
  return [...base, { id, at }].slice(-40);
}

export interface CompanionGems {
  total: number;
  today: number;
  week: number;
}

const WORK: XpEvent["kind"][] = ["assignment", "task"];

/**
 * Gems your companions' perks paid. `earned` and `adopted` give each
 * companion's stage now (perks follow how grown it is). Capped per day.
 */
export function companionGems(events: XpEvent[], opts: { log?: PetLog; equipped: string | null; adopted?: Record<string, number>; earned: number; today: string }): CompanionGems {
  const windows = petWindows(opts.log, opts.equipped);
  const out: CompanionGems = { total: 0, today: 0, week: 0 };
  if (!windows.length) return out;
  const monday = DateTime.fromISO(opts.today).startOf("week").toISODate()!;
  const perDay = new Map<string, number>();
  const firstOf = new Map<string, number>();
  // The first piece of work each day (for Warm start).
  for (const e of events) {
    if (!WORK.includes(e.kind) || e.xp <= 0) continue;
    const t = Date.parse(e.at);
    const cur = firstOf.get(e.day);
    if (cur === undefined || t < cur) firstOf.set(e.day, t);
  }
  for (const e of events) {
    if (!WORK.includes(e.kind) || e.xp <= 0) continue;
    const t = Date.parse(e.at);
    const w = windows.find((x) => t >= x.from && t < x.to);
    if (!w) continue;
    const pet = PETS[w.id];
    if (!pet) continue;
    const lvl = perkLevel(stageFor(Math.max(0, opts.earned - (opts.adopted?.[w.id] ?? opts.earned))).stage);
    if (!lvl) continue;
    const s = pet.species;
    let gems = 0;
    if (s === "sprout") gems = FLAT.sprout![lvl - 1];
    else if (s === "mochi") gems = firstOf.get(e.day) === t ? FLAT.mochi![lvl - 1] : 0;
    else if (s === "owl") gems = e.hour !== undefined && nightHour(e.hour) ? Math.round(e.xp * SHARE.owl![lvl - 1]) : 0;
    else if (s === "fox") gems = e.early ? Math.round(e.xp * SHARE.fox![lvl - 1]) : 0;
    else gems = Math.round(e.xp * SHARE.dragon![lvl - 1]);
    const used = perDay.get(e.day) ?? 0;
    gems = Math.max(0, Math.min(gems, PERKS[s].cap - used));
    if (!gems) continue;
    perDay.set(e.day, used + gems);
    out.total += gems;
    if (e.day === opts.today) out.today += gems;
    if (e.day >= monday && e.day <= opts.today) out.week += gems;
  }
  return out;
}
