/* Docket service worker: makes the installed app work like an app.
 *  - Opens with no signal: pages and your data (assignments, classes,
 *    notes, tasks…) come from the last time you were online.
 *  - Push notifications.
 * Everything is network-first, so online you always see fresh data; the
 * cache is only a fallback. Bump VERSION to drop old caches. */
const VERSION = "v6";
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

self.addEventListener("fetch", (event) => {
  const req = event.request;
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
