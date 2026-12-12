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

/*
 * Live answers seen on this page (server first paint included). The service
 * worker answers from its saved copy when the network is down or slow and
 * marks it; that copy may be days old, so it only fills an empty screen
 * (opening offline) and never replaces live data already shown.
 */
const live = new Set<string>();
const keyOf = (url: string) => new URL(url, "http://x").pathname + new URL(url, "http://x").search;
export function markLive(urls: Iterable<string>) {
  for (const u of urls) live.add(keyOf(u));
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- callers type it, like res.json()
export async function readJson(url: string, res: Response): Promise<any> {
  if (!res.ok) throw new Error(`Request failed: ${res.status}`);
  const saved = res.headers.get("X-Docket-Saved-Copy") === "1";
  if (saved && live.has(keyOf(url))) throw new Error("Offline: keeping what's on screen");
  const body = await res.json();
  if (!saved) live.add(keyOf(url));
  return body;
}

const single = (url: string) => fetch(url).then((res) => readJson(url, res));

// The service worker's data cache, whatever version it's on.
export async function offlineCache(): Promise<Cache | null> {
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
  for (const [u, r] of byUrl) if (r && r.status >= 200 && r.status < 300) live.add(keyOf(u));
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

/** The server's first-paint answers are live data: mark them, and refresh
 * the offline copies with them (a page drawn by the server never fetched,
 * so the saved copies could otherwise stay days old). */
export async function keepFirstPaint(fallback: Record<string, unknown>) {
  markLive(Object.keys(fallback));
  const cache = await offlineCache();
  if (!cache) return;
  for (const [u, body] of Object.entries(fallback)) {
    if (OFFLINE_PATHS.has(u.split("?")[0])) void cache.put(new URL(u, location.origin).toString(), new Response(JSON.stringify(body), { headers: { "Content-Type": "application/json" } })).catch(() => {});
  }
}

export function batchFetch(url: string): Promise<unknown> {
  return new Promise((resolve, reject) => {
    queue.push({ url, resolve, reject });
    if (!timer) timer = setTimeout(() => void flush(), WINDOW_MS);
  });
}
