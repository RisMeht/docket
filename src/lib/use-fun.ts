"use client";

import useSWR from "swr";
import { fetcher } from "@/lib/types";
import { modeFromPayload, type FunMode } from "@/lib/fun-mode";

type Payload = { state?: { prefs?: { enabled?: boolean; modeChosen?: string } } | null; shared?: boolean; mode?: FunMode };

/**
 * Simple or Fun, without the rewards engine (lib/fun-mode.ts). Reads the same
 * /api/rewards answer the app shell preloads, so the first paint already
 * knows. Anything Fun-only checks `fun` and loads its own code only then.
 */
export function useFun() {
  const { data, mutate } = useSWR<Payload>("/api/rewards", fetcher, { revalidateOnFocus: false, dedupingInterval: 30_000 });
  const shared = !!data?.shared;
  const mode = modeFromPayload(data);
  return {
    /** The answer has arrived (before it, `fun` is false: nothing extra loads). */
    loaded: !!data,
    /** Rewards and seasonal effects are on for this account. */
    fun: !!data && !shared && mode.fun,
    chosen: mode.chosen,
    /** Someone viewing a shared workspace: no rewards either way. */
    shared,
    /** Not chosen yet: ask once (onboarding for new accounts, a sheet for the rest). */
    ask: !!data && !shared && !mode.chosen,
    /** Save Simple (false) or Fun (true). */
    choose: (fun: boolean) => setMode(fun, (fn, opts) => mutate(fn, opts)),
  };
}

/** Choose Simple or Fun (the onboarding step, the one-time sheet, Settings).
 * Works for accounts that never opened Rewards; the answer is shown at once. */
export async function setMode(fun: boolean, mutate: (fn: (cur?: Payload) => Payload | undefined, opts: { revalidate: boolean }) => unknown) {
  const today = new Date().toLocaleDateString("en-CA");
  mutate((cur) => cur && { ...cur, mode: { fun, chosen: true }, state: cur.state ? { ...cur.state, prefs: { ...cur.state.prefs, enabled: fun, modeChosen: today } } : cur.state }, { revalidate: false });
  const res = await fetch("/api/rewards", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type: "prefs", prefs: { enabled: fun } }) });
  if (!res.ok) throw new Error("That didn't save. Try again.");
  const { state } = (await res.json()) as { state: Payload["state"] };
  mutate((cur) => ({ ...(cur ?? {}), state, mode: { fun, chosen: true } }), { revalidate: false });
}

type LightPrefs = { enabled?: boolean; modeChosen?: string; xmas?: boolean; xmasScene?: boolean; xmasSound?: boolean; snow?: boolean };

/** The few reward prefs the app shell reads (Christmas mode, snow), with
 * setters, without loading the rewards engine. */
export function useRewardPrefs() {
  const { data, mutate } = useSWR<Payload & { state?: { prefs?: LightPrefs } | null }>("/api/rewards", fetcher, { revalidateOnFocus: false, dedupingInterval: 30_000 });
  const prefs: LightPrefs = data?.state?.prefs ?? {};
  const send = async (body: unknown, change: Partial<LightPrefs>) => {
    await mutate((cur) => (cur?.state ? { ...cur, state: { ...cur.state, prefs: { ...cur.state.prefs, ...change } } } : cur), { revalidate: false });
    const res = await fetch("/api/rewards", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    if (!res.ok) return void mutate();
    const { state } = (await res.json()) as { state: Payload["state"] };
    await mutate((cur) => ({ ...(cur ?? {}), state }), { revalidate: false });
  };
  return {
    loaded: !!data,
    fun: !!data && !data.shared && modeFromPayload(data).fun,
    prefs,
    setPrefs: (p: Partial<Omit<LightPrefs, "enabled" | "modeChosen">>) => send({ type: "prefs", prefs: p }, p),
    setSnow: (on: boolean) => send({ type: "snow", on }, { snow: on }),
  };
}
