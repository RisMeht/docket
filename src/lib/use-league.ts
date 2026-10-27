"use client";

import { useCallback, useEffect, useRef } from "react";
import useSWR from "swr";
import { toast } from "sonner";
import { fetcher } from "@/lib/types";
import type { LeagueView } from "@/lib/rewards/league";

type Payload = { league: LeagueView | null };

async function post(type: "join" | "leave" | "sync") {
  const res = await fetch("/api/rewards/league", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type }) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? "That didn't work");
  return data as Payload;
}

/** The weekly league (on by default, students can leave). */
export function useLeague(enabled = true) {
  const { data, error, mutate, isLoading } = useSWR<Payload>(enabled ? "/api/rewards/league" : null, fetcher, { revalidateOnFocus: false, dedupingInterval: 60_000 });
  const league = data?.league ?? null;
  const act = useCallback(
    async (type: "join" | "leave" | "sync", ok?: string) => {
      try {
        const next = await post(type);
        await mutate(next, { revalidate: false });
        if (ok) toast.success(ok);
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "That didn't work");
      }
    },
    [mutate]
  );
  return { league, error, retry: mutate, isLoading, join: () => act("join", "You're in the league"), leave: () => act("leave", "You left the league"), sync: () => act("sync") };
}

/** Pushes this student's week to the league a moment after their XP changes. */
export function useLeagueSync(earned: number | undefined, joined: boolean, sync: () => Promise<void>) {
  const last = useRef<number | undefined>(undefined);
  useEffect(() => {
    if (!joined || earned === undefined) return;
    if (last.current === undefined) {
      last.current = earned;
      return;
    }
    if (last.current === earned) return;
    last.current = earned;
    const t = setTimeout(() => void sync(), 2500);
    return () => clearTimeout(t);
  }, [earned, joined, sync]);
}
