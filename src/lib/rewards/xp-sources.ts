import { RULES } from "@/lib/rewards/engine";
import { FOCUS_DAILY_MAX } from "@/lib/rewards/focus-cap";

/** Every way to earn XP, with its cap, in the student's words. Built from
 * RULES so the card can never drift from the engine. */
export interface XpSource {
  id: string;
  label: string;
  earns: string;
  cap: string;
}

export function xpSources(): XpSource[] {
  return [
    { id: "assignment", label: "Assignments", earns: "Bigger and earlier work pays more", cap: `Up to ${RULES.assignmentsPerDay} a day` },
    { id: "task", label: "Your tasks", earns: `${RULES.taskBase} XP, more with steps and focus`, cap: `${RULES.taskXpPerDay} XP a day` },
    { id: "focus", label: "Focus time", earns: `+1 XP per ${RULES.taskFocusPerMinutes} active minutes on a task`, cap: `${FOCUS_DAILY_MAX / 60} hours a day, +${RULES.taskFocusMax} a task` },
    { id: "quest", label: "Daily quests", earns: `${RULES.questXp} XP each, +${RULES.allQuestsXp} for all three`, cap: `${RULES.questXp * 3 + RULES.allQuestsXp} XP a day` },
    { id: "streak", label: "Streak", earns: `+${RULES.streakBonusPer} XP per streak day`, cap: `${RULES.streakBonusPer * RULES.streakBonusMaxDays} XP a day` },
    { id: "day", label: "Clear the day", earns: `Finish everything due (${RULES.clearTheDayMinDue}+)`, cap: `${RULES.clearTheDay} XP a day` },
    { id: "week", label: "Clean week", earns: "Nothing late all week", cap: `${RULES.cleanWeek} XP a week` },
  ];
}

export const DAILY_CEILING = RULES.dailyCeiling;
