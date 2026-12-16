/*
 * Simple or Fun (Dec 2026 simplify pass, docs/SIMPLIFY_PLAN.md).
 *
 * Fun = rewards, XP, gems, streaks, quests, leagues, friends, shop, pets, the
 * holiday event and seasonal effects. It's the existing `RewardPrefs.enabled`
 * switch, so nobody's data moves: switching to Simple hides everything and
 * loses nothing.
 *
 * - New accounts (created on or after SIMPLE_MODE_SINCE) choose in
 *   onboarding; until they do, they get Simple.
 * - Existing accounts are asked once (a sheet); until they answer, they keep
 *   what they had (on, unless they'd turned Rewards off).
 * - While Simple, the streak is frozen: those days count as break days.
 *
 * This file stays tiny and import-free so the app shell can read the mode
 * without loading the rewards engine or the shop catalog.
 */

/** Accounts created from this moment on start Simple until they choose.
 * The moment the simplify pass reaches production (3.26.0): accounts made
 * before it never saw the Simple/Fun onboarding step, so they get the
 * one-time sheet instead. Restamp to the exact merge time on ship. */
export const SIMPLE_MODE_SINCE = "2026-12-16T23:00:00.000Z";

export type FunMode = {
  /** Fun is on: show rewards and seasonal effects. */
  fun: boolean;
  /** The student has answered Simple or Fun. */
  chosen: boolean;
};

type ModePrefs = { enabled?: boolean; modeChosen?: string } | null | undefined;

export function isNewAccount(createdAt: Date | string | null | undefined): boolean {
  if (!createdAt) return false;
  const t = typeof createdAt === "string" ? Date.parse(createdAt) : createdAt.getTime();
  return Number.isFinite(t) && t >= Date.parse(SIMPLE_MODE_SINCE);
}

/** Simple or Fun for an account, from its saved reward prefs (null when it
 * has never opened Rewards) and when the account was made. */
export function resolveMode(prefs: ModePrefs, createdAt: Date | string | null | undefined): FunMode {
  if (prefs?.modeChosen) return { fun: prefs.enabled !== false, chosen: true };
  if (isNewAccount(createdAt)) return { fun: false, chosen: false };
  return { fun: prefs?.enabled !== false, chosen: false };
}

/** What a change of the Fun switch writes into the prefs: the choice is
 * remembered, and the streak freezes while Simple (the Simple stretch becomes
 * a break once Fun is back on). `today` is yyyy-mm-dd in the student's zone. */
export function modePatch<P extends { enabled: boolean; modeChosen?: string; simpleSince?: string; breaks?: { start: string; end: string }[] }>(prefs: P, fun: boolean, today: string): P {
  const next: P = { ...prefs, enabled: fun, modeChosen: today };
  if (!fun) {
    if (!prefs.simpleSince || prefs.enabled) next.simpleSince = today;
    return next;
  }
  if (prefs.simpleSince) {
    const start = prefs.simpleSince;
    delete next.simpleSince;
    if (start <= today) next.breaks = [...(prefs.breaks ?? []), { start, end: today }].slice(-12);
  }
  return next;
}

/** Saved breaks plus the open Simple stretch (frozen streak), up to today. */
export function breaksWithSimple(prefs: { breaks?: { start: string; end: string }[]; simpleSince?: string; enabled?: boolean }, today: string) {
  const saved = prefs.breaks ?? [];
  return prefs.simpleSince && prefs.enabled === false ? [...saved, { start: prefs.simpleSince, end: today }] : saved;
}

type PayloadLike = { state?: { prefs?: ModePrefs } | null; shared?: boolean; mode?: FunMode } | null | undefined;

/** The mode from an /api/rewards answer. A saved choice in the state wins
 * (it's fresher than `mode` after a change); otherwise the server's `mode`. */
export function modeFromPayload(data: PayloadLike): FunMode {
  const prefs = data?.state?.prefs;
  if (prefs?.modeChosen) return { fun: prefs.enabled !== false, chosen: true };
  return data?.mode ?? { fun: prefs?.enabled !== false, chosen: false };
}
