import { useCallback, useEffect, useMemo, useState } from "react";
import Storage from "expo-sqlite/kv-store";
// The website's own rewards maths (src/lib/rewards), shared as-is, so XP,
// levels, streaks, quests and gems match docketplanner.me exactly.
import { computeProgress, isDigital, type Progress } from "@/lib/rewards/engine";
import { holidayGems, holidayOn } from "@/lib/rewards/holiday";
import { companionGems } from "@/lib/rewards/pets";
import { api } from "./api";
import { useStore } from "./store";

export interface RewardsState {
  startedAt: string;
  spent: number;
  unlocked: string[];
  equipped: Record<string, string | null | undefined>;
  wishlist?: string[];
  chest?: { day: string } | null;
  prefs: { enabled?: boolean; boosts?: never[]; breaks?: never[]; holiday?: never; petLog?: never; pets?: Record<string, number> } & Record<string, unknown>;
  freezes: number;
  frozenDays: string[];
  awarded: string[];
}

const KEY = "docket.rewards.v1";
// One request per five minutes however many screens show rewards.
let lastLoad = 0;
let inflight: Promise<RewardsState | null> | null = null;
const listeners = new Set<(s: RewardsState) => void>();

function fetchState(force: boolean): Promise<RewardsState | null> {
  if (!force && Date.now() - lastLoad < 5 * 60_000) return Promise.resolve(null);
  if (inflight) return inflight;
  inflight = api<{ state: RewardsState | null }>("/api/rewards")
    .then((r) => {
      lastLoad = Date.now();
      if (r.state) {
        Storage.setItem(KEY, JSON.stringify(r.state)).catch(() => {});
        listeners.forEach((l) => l(r.state!));
      }
      return r.state;
    })
    .finally(() => {
      inflight = null;
    });
  return inflight;
}

/** Sends one Rewards action (buy, equip, chest, start...) to the server,
 * which checks gems and availability. The state it returns is the truth,
 * so a purchase survives closing the app. */
export async function rewardsAct<P = unknown>(action: Record<string, unknown>): Promise<{ state: RewardsState; prize: P | null }> {
  const r = await api<{ state: RewardsState; prize: P | null }>("/api/rewards", { method: "POST", json: action });
  if (r.state) {
    lastLoad = Date.now();
    Storage.setItem(KEY, JSON.stringify(r.state)).catch(() => {});
    listeners.forEach((l) => l(r.state));
  }
  return r;
}

/**
 * Christmas mode (the website's useChristmas): on by default for everyone
 * from Dec 1 to Jan 4; rewards prefs `xmas: false` turns it off and
 * `xmasScene: false` keeps the student's own background. Reads only the
 * cached prefs, so every screen can afford it.
 */
export function useChristmas() {
  const [prefs, setPrefs] = useState<Record<string, unknown> | undefined>(() => cached()?.prefs);
  useEffect(() => {
    const l = (s: RewardsState) => setPrefs(s.prefs);
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  }, []);
  const today = new Date().toLocaleDateString("en-CA");
  const season = holidayOn(today);
  const on = season && prefs?.xmas !== false;
  return {
    season,
    on,
    scene: on && prefs?.xmasScene !== false,
    set: (v: boolean) => rewardsAct({ type: "prefs", prefs: { xmas: v } }),
    setScene: (v: boolean) => rewardsAct({ type: "prefs", prefs: { xmasScene: v } }),
  };
}

function cached(): RewardsState | null {
  try {
    const raw = Storage.getItemSync(KEY);
    return raw ? (JSON.parse(raw) as RewardsState) : null;
  } catch {
    return null;
  }
}

/** Rewards: what was bought comes from the server (a tiny row); everything
 * earned is worked out on the phone from the work it already has. */
export function useRewards() {
  const { assignments, tasks, me } = useStore();
  const [state, setState] = useState<RewardsState | null>(cached);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async (force = false) => {
    try {
      await fetchState(force);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, []);

  useEffect(() => {
    listeners.add(setState);
    fetchState(false)
      .then(() => setFailed(false))
      .catch(() => setFailed(true));
    return () => {
      listeners.delete(setState);
    };
  }, [load]);

  const progress: Progress | null = useMemo(() => {
    if (!state || !me) return null;
    try {
      const p = computeProgress({
        assignments: assignments.map((a) => ({
          id: a.id,
          name: a.name,
          dueAt: a.dueAt,
          completed: a.status === "completed",
          completedAt: a.completedAt ?? null,
          submittedAt: a.submittedAt,
          points: a.pointsPossible,
          excused: a.excused ?? a.status === "excused",
          digital: isDigital(a.submissionTypes),
          courseId: a.courseId,
        })),
        tasks: tasks.map((k) => ({
          id: k.id,
          title: k.title,
          createdAt: k.createdAt ?? new Date(0).toISOString(),
          completed: k.completed,
          completedAt: k.completedAt ?? null,
          steps: (k.subtasks ?? []).filter((s) => s.done).length,
          focusMinutes: k.focusMinutes ?? null,
        })),
        state: { startedAt: state.startedAt, awarded: state.awarded ?? [], frozenDays: state.frozenDays ?? [], boosts: state.prefs?.boosts ?? [], breaks: state.prefs?.breaks ?? [] },
        timezone: me.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone,
        now: new Date(),
        seed: state.startedAt,
      });
      p.bonus += holidayGems(p.events, p.today, state.prefs?.holiday);
      p.bonus += companionGems(p.events, { log: state.prefs?.petLog, equipped: state.equipped?.pet ?? null, adopted: state.prefs?.pets, earned: p.earned, today: p.today }).total;
      return p;
    } catch {
      return null;
    }
  }, [assignments, tasks, state, me]);

  const balance = state && progress ? Math.max(0, progress.earned + progress.bonus - state.spent) : 0;
  const enabled = state?.prefs?.enabled !== false;
  return { state, progress, balance, enabled, failed, reload: () => load(true) };
}
