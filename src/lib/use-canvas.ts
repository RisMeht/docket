"use client";

import useSWR from "swr";
import { fetcher } from "@/lib/types";

export type CanvasQuery = Record<string, string | string[] | undefined>;

function key(path: string, q: CanvasQuery = {}, all = false): string {
  const sp = new URLSearchParams({ path });
  if (all) sp.set("all", "1");
  for (const [k, v] of Object.entries(q)) {
    if (v === undefined) continue;
    for (const x of Array.isArray(v) ? v : [v]) sp.append(k, x);
  }
  return `/api/canvas/live?${sp.toString()}`;
}

/** Live Canvas data (nothing stored on Docket's side). Pass `null` as the
 * path to hold off. Not polled; it refreshes when the tab comes back after
 * a couple of minutes, like everything else. */
export function useCanvas<T = unknown>(path: string | null, q?: CanvasQuery, opts: { all?: boolean } = {}) {
  const { data, error, isLoading, mutate } = useSWR<{ data: T | null; status?: number }>(path ? key(path, q, opts.all) : null, fetcher, { revalidateOnFocus: false, shouldRetryOnError: false });
  return { data: (data?.data ?? undefined) as T | undefined, status: data?.status, error: error as Error | undefined, loading: isLoading, mutate, retry: () => path ? mutate(() => fetcher(key(path, q, opts.all), { cache: "no-store" }), { revalidate: false }) : Promise.resolve(undefined) };
}

/** A Canvas write through the gateway. Throws with the server's plain message. */
export async function canvasWrite<T = unknown>(method: "POST" | "PUT" | "DELETE", path: string, body?: unknown, params?: Record<string, string | string[]>): Promise<T> {
  const res = await fetch("/api/canvas/live", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ method, path, body, params }),
  });
  const json = (await res.json().catch(() => ({}))) as { data?: T; error?: string };
  if (!res.ok) throw new Error(json.error ?? "Canvas didn't accept that.");
  return json.data as T;
}
