/*
 * What your companion says on Today: one useful line about what to do
 * next, tuned to its perk so the tip and the gems point the same way.
 * Pure (tested in buddy.test.ts).
 */

import type { Species } from "@/lib/rewards/catalog";
import type { Stage } from "@/lib/rewards/pets";
import { nightHour } from "@/lib/rewards/pets";

export interface BuddyNext {
  title: string;
  /** Whole days from today until it's due (0 = today). */
  days: number;
  /** "today", "tomorrow", "Friday". */
  when: string;
  /** An assignment that counts as early if turned in a day ahead. */
  assignment: boolean;
}

export interface BuddyInput {
  name: string;
  species: Species;
  stage: Stage;
  /** The perk's short label for its stage, like "+35% after 6 PM". */
  perk: string;
  /** XP left before the egg hatches. */
  toHatch: number;
  streak: number;
  streakAtRisk: boolean;
  todayDone: number;
  dueToday: number;
  missing: number;
  hour: number;
  next: BuddyNext | null;
}

export interface BuddyLine {
  text: string;
  /** What the button does, if there's something to start. */
  cta: "start" | null;
}

export function buddyLine(i: BuddyInput): BuddyLine {
  const n = i.next;
  const start = n ? ("start" as const) : null;
  if (i.stage === "egg") {
    return { text: `Still in my shell. ${i.toHatch.toLocaleString()} more XP and I hatch${n ? `. ${n.title} would help` : ""}.`, cta: start };
  }
  if (i.streak > 0 && i.streakAtRisk) {
    return { text: `Your ${i.streak} day streak needs one thing today.${n ? ` ${n.title} would keep it going.` : " Even a small task counts."}`, cta: start };
  }
  if (i.missing > 0 && i.todayDone === 0) {
    return { text: `${i.missing} ${i.missing === 1 ? "thing is" : "things are"} late. Let's knock one out first. It gets easier after that.`, cta: null };
  }
  // The perk-shaped tip.
  if (i.species === "owl" && nightHour(i.hour)) {
    return { text: `It's night owl time. What you finish now pays ${i.perk.replace(" after 6 PM", "")} gems.${n ? ` ${n.title} is next.` : ""}`, cta: start };
  }
  if (i.species === "fox" && n?.assignment && n.days >= 2) {
    return { text: `${n.title} is due ${n.when}. Turn it in a day early and I add ${i.perk.replace(" early work", "")} gems.`, cta: start };
  }
  if (i.species === "mochi" && i.todayDone === 0) {
    return { text: `Your first thing today pays ${i.perk.replace(" first thing", "")} gems.${n ? ` How about ${n.title}?` : ""}`, cta: start };
  }
  if (i.dueToday > 0 && n && n.days === 0) {
    return { text: `${i.dueToday} due today. ${n.title} is first. I'll be right here.`, cta: start };
  }
  if (i.todayDone > 0) {
    return { text: i.todayDone >= 3 ? `${i.todayDone} done today. That's a great day.` : `${i.todayDone} done today. ${n ? `Next up: ${n.title}, due ${n.when}.` : "Nothing else is due soon."}`, cta: i.todayDone >= 3 ? null : start };
  }
  if (n) return { text: `Nothing due today. Getting ahead on ${n.title} (due ${n.when}) would feel good.`, cta: start };
  return { text: "Nothing due for two weeks. Enjoy it, or make a task for something you want to get done.", cta: null };
}

export interface NudgeInput {
  species: Species;
  stage: Stage;
  /** The perk's short label for its stage, like "+35% after 6 PM". */
  perk: string;
  toHatch: number;
  streak: number;
  streakAtRisk: boolean;
  todayDone: number;
  hour: number;
  /** What's next, if anything: an assignment, and whole days until it's due. */
  pick: { assignment: boolean; days: number } | null;
}

/**
 * The companion's one line under What's next: how finishing the pick pays
 * off with its perk. Short, so it never competes with the reason above it.
 */
export function perkNudge(i: NudgeInput): string {
  if (i.streak > 0 && i.streakAtRisk) return `Your ${i.streak} day streak needs one thing today.`;
  if (i.stage === "egg") return `${i.toHatch.toLocaleString()} XP until I hatch.`;
  const n = i.pick;
  switch (i.species) {
    case "owl":
      return nightHour(i.hour) ? `Night owl time: ${i.perk.replace(" after 6 PM", "")} gems on what you finish now.` : `After 6 PM I add ${i.perk.replace(" after 6 PM", "")} gems.`;
    case "fox":
      return n?.assignment && n.days >= 1 ? `Turn it in a day early and I add ${i.perk.replace(" early work", "")} gems.` : `Early work pays ${i.perk.replace(" early work", "")} gems with me.`;
    case "mochi":
      return i.todayDone === 0 ? `Your first thing today pays ${i.perk.replace(" first thing", "")} gems.` : "Warm start is done for today. See you tomorrow.";
    case "sprout":
      return `${i.perk.replace(" per thing", "")} ${i.perk.startsWith("+1 ") ? "gem" : "gems"} for every thing you finish.`;
    case "dragon":
      return `${i.perk.replace(" everything", "")} gems on everything you finish.`;
  }
}
