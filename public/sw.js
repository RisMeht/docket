/* Docket service worker: makes the installed app work like an app.
 *  - Opens with no signal: pages and your data (assignments, classes,
 *    notes, tasks…) come from the last time you were online.
 *  - Push notifications.
 *  - Opening the app (no Docket window open yet) paints the last Today at
 *    once and refreshes it behind the scenes (launchToday below).
 * Everything else is network-first, so online you always see fresh data;
 * the cache is only a fallback. Bump VERSION to drop old caches. */
const VERSION = "v8";
// Classes the student saved for offline. Not versioned, so a new build of
// the app keeps them (sign-out clears them).
const KEEP = "keep-docket-classes";
const STATIC = `docket-static-${VERSION}`;
const PAGES = `docket-pages-${VERSION}`;
const DATA = `docket-data-${VERSION}`;
const OFFLINE_URL = "/offline";

// Data that's safe and useful to keep for offline viewing. The app also
// writes these when it loads them together (OFFLINE_PATHS in
// src/lib/batch-paths.ts; keep the two in step).
const DATA_PATHS = [
  "/api/assignments",
  "/api/courses",
  "/api/tasks",
  "/api/notes",
  "/api/auth/me",
  "/api/inbox",
  "/api/discussions",
  "/api/ics-calendars",
  "/api/google-calendar/events",
  "/api/workspaces",
  "/api/notifications",
  "/api/lists",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(STATIC)
      .then((c) => c.addAll([OFFLINE_URL, "/pwa-icon-192", "/icon.svg"]))
      .catch(() => {})
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("docket-") && !k.endsWith(VERSION)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Signing out (or switching accounts) wipes the saved data.
self.addEventListener("message", (event) => {
  if (event.data === "clear-data") {
    event.waitUntil(Promise.all([caches.delete(DATA), caches.delete(PAGES), caches.delete(KEEP)]));
    return;
  }
  const msg = event.data;
  if (msg && msg.type === "keep" && Array.isArray(msg.urls)) {
    const port = event.ports && event.ports[0];
    event.waitUntil(
      (async () => {
        const cache = await caches.open(KEEP);
        let done = 0;
        for (const u of msg.urls.slice(0, 400)) {
          try {
            const res = await fetch(u, { credentials: "same-origin" });
            if (res.ok) await cache.put(u, res);
          } catch {}
          done++;
          if (port) port.postMessage({ done, total: msg.urls.length });
        }
        if (port) port.postMessage({ finished: true });
      })()
    );
  }
  if (msg && msg.type === "unkeep" && Array.isArray(msg.urls)) {
    event.waitUntil(caches.open(KEEP).then((c) => Promise.all(msg.urls.map((u) => c.delete(u)))));
  }
});

function cacheable(res) {
  return res && res.ok && res.type === "basic" && !res.redirected;
}

/** Network first; on failure (or a slow network) fall back to the cache. */
async function networkFirst(request, cacheName, timeoutMs, markSaved) {
  const cache = await caches.open(cacheName);
  try {
    const res = await (timeoutMs
      ? Promise.race([fetch(request), new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), timeoutMs))])
      : fetch(request));
    if (cacheable(res)) cache.put(request, res.clone());
    return res;
  } catch (err) {
    const hit = await cache.match(request, { ignoreVary: true });
    if (hit && markSaved) {
      const headers = new Headers(hit.headers);
      headers.set("X-Docket-Saved-Copy", "1");
      return new Response(hit.body, { status: hit.status, statusText: hit.statusText, headers });
    }
    if (hit) return hit;
    throw err;
  }
}

/** Background pictures: show the saved copy at once (so a slow network
 * never leaves the flat base color), and refresh it quietly. */
async function staleWhileRevalidate(request) {
  const cache = await caches.open(STATIC);
  const hit = await cache.match(request);
  const refresh = fetch(request)
    .then((res) => {
      if (cacheable(res)) cache.put(request, res.clone());
      return res;
    })
    .catch(() => null);
  if (hit) return hit;
  return (await refresh) || Response.error();
}

async function cacheFirst(request) {
  const cache = await caches.open(STATIC);
  const hit = await cache.match(request);
  if (hit) return hit;
  const res = await fetch(request);
  if (cacheable(res)) cache.put(request, res.clone());
  return res;
}

// Shared to Docket from another app (manifest share_target, 3.23.0). Files
// are kept in IndexedDB ("docket-share"), so they survive reloads and a
// sign-in, and Today opens the "Share to Docket" sheet. Links and text alone
// go to New task, as before.
const SHARE_DB = "docket-share";
function shareDb() {
  return new Promise((resolve, reject) => {
    const q = indexedDB.open(SHARE_DB, 1);
    q.onupgradeneeded = () => q.result.createObjectStore("inbox", { keyPath: "id" });
    q.onsuccess = () => resolve(q.result);
    q.onerror = () => reject(q.error);
  });
}
async function receiveShare(req) {
  const back = (path) => Response.redirect(new URL(path, self.location.origin).href, 303);
  let form;
  try { form = await req.formData(); } catch { return back("/today"); }
  const field = (k) => { const v = form.get(k); return typeof v === "string" ? v.slice(0, 2000) : ""; };
  const title = field("share_title"), text = field("share_text"), url = field("share_url");
  const files = form.getAll("files").filter((f) => typeof f !== "string" && f.size > 0).slice(0, 20);
  if (!files.length) {
    const q = new URLSearchParams();
    if (title) q.set("share_title", title);
    if (text) q.set("share_text", text);
    if (url) q.set("share_url", url);
    return back(`/today?${q}`);
  }
  const id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  try {
    const db = await shareDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction("inbox", "readwrite");
      tx.objectStore("inbox").put({ id, at: Date.now(), title, text, url, files: files.map((f) => ({ name: f.name || "Shared file", type: f.type, size: f.size, blob: f })) });
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    return back("/today?shared=lost");
  }
  return back(`/today?shared=${id}`);
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method === "POST" && new URL(req.url).pathname === "/share-target") {
    event.respondWith(receiveShare(req));
    return;
  }
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  // Next's in-app navigation payloads: always live (never cached here).
  if (req.headers.get("RSC") || req.headers.get("Next-Router-State-Tree") || url.searchParams.has("_rsc")) return;

  // Built JS/CSS/fonts, icons and theme pictures never change under the same
  // URL (pictures are kept so themes show offline and on slow wifi).
  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/pwa-icon-") || url.pathname.startsWith("/splash/") || url.pathname === "/icon.svg") {
    event.respondWith(cacheFirst(req));
    return;
  }

  if (url.pathname.startsWith("/scenes/") || url.pathname.startsWith("/themes/")) {
    event.respondWith(staleWhileRevalidate(req));
    return;
  }

  // Saved classes: live when online, the saved copy when there's no signal.
  if (url.pathname.startsWith("/api/courses/") || url.pathname.startsWith("/api/files/")) {
    event.respondWith(
      fetch(req).then(
        (res) => res,
        async () => {
          const hit = await (await caches.open(KEEP)).match(url.pathname + url.search);
          if (hit) return hit;
          const data = await caches.open(DATA);
          return (await data.match(req, { ignoreVary: true })) || Response.error();
        }
      )
    );
    return;
  }

  if (DATA_PATHS.some((p) => url.pathname === p || url.pathname.startsWith(p + "/"))) {
    // A saved copy is marked, so the app never lets it replace newer data
    // already on screen (a laptop waking up offline once swapped a connected
    // account for a days-old "Canvas not connected" copy).
    event.respondWith(networkFirst(req, DATA, 8000, true));
    return;
  }

  // Opening the app: the last Today, straight from the cache.
  if (req.mode === "navigate" && url.pathname === "/today" && !url.search) {
    event.respondWith(launchToday(event, req));
    return;
  }

  // Pages: wait for the network however long it takes. A saved page is only
  // for when there's no connection at all; serving an old one just because
  // the server was slow loaded an old build, so every click after that
  // failed and reloaded the whole app.
  if (req.mode === "navigate") {
    event.respondWith(
      networkFirst(req, PAGES, 0).catch(async () => {
        const cache = await caches.open(PAGES);
        return (
          (await cache.match("/today", { ignoreSearch: true })) ||
          (await caches.match(OFFLINE_URL)) ||
          new Response("You're offline.", { status: 503, headers: { "Content-Type": "text/plain" } })
        );
      })
    );
  }
});

/** A launch is a /today navigation with no Docket window open (opening the
 * home-screen app, or the first tab). Then the Today saved last time (same
 * day, under 8 hours old) shows at once, before the server has answered, and
 * the fresh page replaces the saved one for next time. Any other navigation
 * (a reload, a link) waits for the network, so a slow server never puts an
 * old build on screen twice: after a deploy the saved copy is used once, and
 * StaleBuildGuard sends the first click to a full page load.
 * The copy is this person's own Today: sign-out and workspace switches clear
 * it ("clear-data"), and a launch whose refresh finds no session (signed out
 * elsewhere, session ended) deletes it and goes to the real page. */
const LAUNCH_MAX_AGE = 8 * 3600_000;
function launchFresh(res) {
  const at = Date.parse(res.headers.get("date") || "");
  if (!at) return false;
  const now = Date.now();
  return now - at < LAUNCH_MAX_AGE && new Date(at).toDateString() === new Date(now).toDateString();
}
async function launchToday(event, req) {
  const wins = await self.clients.matchAll({ type: "window" });
  const cache = await caches.open(PAGES);
  if (!wins.length) {
    const hit = await cache.match(req.url, { ignoreVary: true });
    if (hit && launchFresh(hit)) {
      event.waitUntil(
        fetch(req)
          .then(async (res) => {
            if (cacheable(res)) return cache.put(req.url, res);
            if (res.type === "opaqueredirect" || res.redirected || res.status === 401 || res.status === 403) {
              await cache.delete(req.url);
              const win = event.resultingClientId && (await self.clients.get(event.resultingClientId));
              if (win && "navigate" in win) await win.navigate(req.url);
            }
          })
          .catch(() => {})
      );
      return hit;
    }
  }
  return networkFirst(req, PAGES, 0).catch(async () => (await cache.match(req.url, { ignoreVary: true })) || (await caches.match(OFFLINE_URL)) || new Response("You're offline.", { status: 503, headers: { "Content-Type": "text/plain" } }));
}

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { title: "Docket", body: event.data ? event.data.text() : "" };
  }
  event.waitUntil(
    self.registration.showNotification(data.title || "Docket", {
      body: data.body || "",
      tag: data.tag,
      icon: "/pwa-icon-192",
      badge: "/pwa-icon-192",
      data: { url: data.url || "/today" },
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL(event.notification.data?.url || "/today", self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((wins) => {
      const open = wins.find((w) => w.url.startsWith(self.location.origin));
      if (open) {
        open.focus();
        return open.navigate(url);
      }
      return self.clients.openWindow(url);
    })
  );
});
