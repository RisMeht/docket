"use client";

import useSWR from "swr";
import { fetcher } from "@/lib/types";
import type { ProjectSummary } from "@/lib/shared/service";

type List = { projects: ProjectSummary[]; searchable: boolean };

export async function sharedPost<T = { ok: boolean }>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as { error?: string }).error || "That didn't work. Try again.");
  return data as T;
}

/** Whether shared projects are on for me (the list answers 404 if not). */
export function useSharedList(enabled = true) {
  const { data, error, mutate, isLoading } = useSWR<List>(enabled ? "/api/shared" : null, fetcher, { refreshInterval: (latest) => (latest ? 30_000 : 0), revalidateOnFocus: true, shouldRetryOnError: false, errorRetryCount: 0 });
  const off = !!error && /404/.test(String(error.message));
  return { data, off, error: off ? null : error, mutate, isLoading };
}
