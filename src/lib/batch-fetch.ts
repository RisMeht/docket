import { BATCHABLE, OFFLINE_PATHS } from "@/lib/batch-paths";

/*
 * Reads asked for at the same moment (a page opening fires a dozen) go to
 * the server as one /api/batch request instead of one request each. Each
 * caller still gets its own answer, failing exactly as a normal request
 * would. Answers are saved where the offline cache keeps them, and with no
 * connection everything falls back to separate requests, which the
 * service worker answers from that cache.
 */
const ALLOWED = new Set<string>(BATCHABLE);
const WINDOW_MS = 12;
type Pending = { url: string; resolve: (v: unknown) => void; reject: (e: unknown) => void };
let queue: Pending[] = [];
let timer: ReturnType<typeof setTimeout> | null = null;

export function batchable(url: string): boolean {
  if (typeof window === "undefined" || !url.startsWith("/api/")) return false;
  return ALLOWED.has(url.split("?")[0]);
}

const single = (url: string) =>
  fetch(url).then((res) => {
    if (!res.ok) throw new Error(`Request failed: ${res.status}`);
    return res.json();
  });

// The service worker's data cache, whatever version it's on.
async function offlineCache(): Promise<Cache | null> {
  try {
    if (!("caches" in window) || !navigator.serviceWorker?.controller) return null;
    const name = (await caches.keys()).find((k) => k.startsWith("docket-data-"));
    return name ? await caches.open(name) : null;
  } catch {
    return null;
  }
}

async function flush() {
  timer = null;
  const batch = queue;
  queue = [];
  if (batch.length === 1) {
    single(batch[0].url).then(batch[0].resolve, batch[0].reject);
    return;
  }
  const urls = [...new Set(batch.map((p) => p.url))];
  let results: { status: number; body: unknown }[];
  try {
    const res = await fetch("/api/batch", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ urls }) });
    if (!res.ok) throw new Error(`Request failed: ${res.status}`);
    results = ((await res.json()) as { results: { status: number; body: unknown }[] }).results;
  } catch {
    // Offline or the batch itself failed: ask one by one.
    for (const p of batch) single(p.url).then(p.resolve, p.reject);
    return;
  }
  const byUrl = new Map(urls.map((u, i) => [u, results[i]]));
  for (const p of batch) {
    const r = byUrl.get(p.url);
    if (r && r.status >= 200 && r.status < 300) p.resolve(r.body);
    else p.reject(new Error(`Request failed: ${r?.status ?? 0}`));
  }
  const cache = await offlineCache();
  if (cache) {
    for (const [u, r] of byUrl) {
      if (r.status >= 200 && r.status < 300 && OFFLINE_PATHS.has(u.split("?")[0])) void cache.put(new URL(u, location.origin).toString(), new Response(JSON.stringify(r.body), { headers: { "Content-Type": "application/json" } })).catch(() => {});
    }
  }
}

export function batchFetch(url: string): Promise<unknown> {
  return new Promise((resolve, reject) => {
    queue.push({ url, resolve, reject });
    if (!timer) timer = setTimeout(() => void flush(), WINDOW_MS);
  });
}
