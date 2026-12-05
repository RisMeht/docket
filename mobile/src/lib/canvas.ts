import { useCallback, useEffect, useState } from "react";
import { api, ApiError } from "./api";

type Query = Record<string, string | string[] | undefined>;

function liveUrl(path: string, q: Query = {}, all = false) {
  const sp = new URLSearchParams({ path });
  if (all) sp.set("all", "1");
  for (const [k, v] of Object.entries(q)) {
    if (v === undefined) continue;
    for (const x of Array.isArray(v) ? v : [v]) sp.append(k, x);
  }
  return `/api/canvas/live?${sp.toString()}`;
}

/** Live Canvas data through Docket's gateway (nothing stored), the
 * website's useCanvas. `null` holds off. */
export function useCanvas<T>(path: string | null, q?: Query, opts: { all?: boolean } = {}) {
  const key = path ? liveUrl(path, q, opts.all) : null;
  const [state, setState] = useState<{ key: string | null; data?: T; status?: number; error?: Error }>({ key: null });
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!key) return;
    let on = true;
    api<{ data: T | null; status?: number }>(key)
      .then((r) => on && setState({ key, data: (r.data ?? undefined) as T | undefined, status: r.status, error: r.status && r.status >= 400 ? new Error("Canvas could not provide this.") : undefined }))
      .catch((e: Error) => on && setState({ key, error: e, status: e instanceof ApiError ? e.status : undefined }));
    return () => {
      on = false;
    };
  }, [key, tick]);
  const fresh = state.key === key;
  return { data: fresh ? state.data : undefined, status: fresh ? state.status : undefined, error: fresh ? state.error : undefined, loading: !!key && !fresh, reload: useCallback(() => setTick((n) => n + 1), []) };
}

/** A Canvas write through the gateway. Throws with the server's plain message. */
export async function canvasWrite<T = unknown>(method: "POST" | "PUT" | "DELETE", path: string, body?: unknown, params?: Record<string, string | string[]>): Promise<T> {
  const r = await api<{ data?: T }>("/api/canvas/live", { method: "POST", json: { method, path, body, params } });
  return r.data as T;
}
