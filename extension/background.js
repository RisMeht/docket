// Manifest V3 service worker. Does all the actual work: fetches courses +
// assignments from Canvas using the student's own ambient Canvas session
// (no token), then pushes the raw result to Docket's /api/extension/sync,
// authenticated the same way — with the student's existing Docket session
// cookie. Both fetches are cross-origin from this service worker's
// perspective, which is fine: a background service worker with
// host_permissions (see manifest.json) isn't bound by a page's CORS
// policy the way a content script is.

// Where Docket lives. The test site works too; syncs go to whichever Docket
// the student last used with this extension.
const DOCKET_ORIGINS = ["https://docketplanner.me", "https://test.docketplanner.me"];
const DOCKET_URL = DOCKET_ORIGINS[0];
const CANVAS_HOST = /^[a-z0-9-]+(\.[a-z0-9-]+)*\.instructure\.com$/;
async function docketOrigin() {
  const { docketOrigin: o } = await chrome.storage.local.get("docketOrigin");
  return DOCKET_ORIGINS.includes(o) ? o : DOCKET_URL;
}
const SYNC_ALARM = "docket-periodic-sync";
const COURSE_CONCURRENCY = 6;
// Background syncs (the timer, opening a Canvas page) are kept rare so
// Docket's database can sleep between them. "Sync now" always runs.
const SYNC_EVERY_MINUTES = 60;
const AUTO_GAP_MS = 30 * 60_000;

function parseNextLink(linkHeader) {
  if (!linkHeader) return null;
  for (const part of linkHeader.split(",")) {
    const match = part.match(/<([^>]+)>;\s*rel="([^"]+)"/);
    if (match && match[2] === "next") return match[1];
  }
  return null;
}

async function fetchAllPages(baseUrl, path, params) {
  const results = [];
  const url = new URL(baseUrl + "/api/v1" + path);
  url.searchParams.set("per_page", "100");
  for (const [key, value] of Object.entries(params ?? {})) {
    if (Array.isArray(value)) value.forEach((v) => url.searchParams.append(key, v));
    else url.searchParams.set(key, value);
  }

  let next = url.toString();
  let pagesFetched = 0;
  const MAX_PAGES = 200; // same ceiling as the server-side sync, for the same reason

  while (next && pagesFetched < MAX_PAGES) {
    const res = await fetch(next, { credentials: "include" });
    if (res.status === 401 || res.status === 403) {
      throw new Error("Not logged into Canvas in this browser right now — open a Canvas page and sign in, then try again.");
    }
    if (!res.ok) throw new Error(`Canvas request failed (${res.status})`);
    const page = await res.json();
    results.push(...page);
    next = parseNextLink(res.headers.get("Link"));
    pagesFetched++;
  }
  return results;
}

async function fetchCourses(baseUrl) {
  const include = ["term", "total_scores", "syllabus_body"];
  const [active, completed] = await Promise.all([
    fetchAllPages(baseUrl, "/courses", { enrollment_state: "active", "include[]": include }),
    fetchAllPages(baseUrl, "/courses", { enrollment_state: "completed", "include[]": include }).catch(() => []),
  ]);
  const byId = new Map();
  for (const c of [...completed, ...active]) byId.set(c.id, c);
  return [...byId.values()];
}

async function fetchAssignments(baseUrl, courseId) {
  return fetchAllPages(baseUrl, `/courses/${courseId}/assignments`, { "include[]": "submission" });
}

async function fetchDiscussions(baseUrl, courseId) {
  return fetchAllPages(baseUrl, `/courses/${courseId}/discussion_topics`, { order_by: "recent_activity", only_announcements: "false" });
}

async function fetchAnnouncements(baseUrl, courseIds) {
  if (courseIds.length === 0) return [];
  const start = new Date();
  start.setFullYear(start.getFullYear() - 1);
  const end = new Date();
  end.setDate(end.getDate() + 1);
  return fetchAllPages(baseUrl, "/announcements", {
    "context_codes[]": courseIds.map((id) => `course_${id}`),
    start_date: start.toISOString(),
    end_date: end.toISOString(),
  });
}

async function fetchInbox(baseUrl) {
  const res = await fetch(`${baseUrl}/api/v1/conversations?per_page=50`, { credentials: "include", headers: { Accept: "application/json" } });
  if (!res.ok) throw new Error(`Inbox ${res.status}`);
  const conversations = await res.json();
  // Full messages for the most recent threads; auto_mark_as_read=false so
  // syncing never marks a teacher's message read.
  const details = {};
  await mapWithConcurrency(conversations.slice(0, 15), 4, async (c) => {
    const r = await fetch(`${baseUrl}/api/v1/conversations/${c.id}?auto_mark_as_read=false`, { credentials: "include", headers: { Accept: "application/json" } }).catch(() => null);
    details[c.id] = r && r.ok ? await r.json() : null;
  });
  return { conversations, details };
}

async function fetchEvents(baseUrl, contextCodes) {
  const start = new Date(Date.now() - 30 * 86400000).toISOString();
  const end = new Date(Date.now() + 180 * 86400000).toISOString();
  const out = [];
  for (let i = 0; i < contextCodes.length; i += 10) {
    out.push(...(await fetchAllPages(baseUrl, "/calendar_events", { type: "event", "context_codes[]": contextCodes.slice(i, i + 10), start_date: start, end_date: end })));
  }
  return out;
}

async function mapWithConcurrency(items, limit, fn) {
  const results = new Array(items.length);
  let cursor = 0;
  async function worker() {
    while (cursor < items.length) {
      const i = cursor++;
      results[i] = await fn(items[i]);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}

async function postSync(body, { manual, partial = false }) {
  return fetch(`${await docketOrigin()}/api/extension/sync`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json", "X-Docket-Sync": manual ? "manual" : "auto", ...(partial ? { "X-Docket-Partial": "1" } : {}) },
    body: JSON.stringify(body),
  });
}

/** `onClasses` (connect only): the class list goes to Docket first, on its
 * own, so the student sees their classes while every class's work loads. */
async function syncNow({ manual = false, onClasses = null } = {}) {
  const { canvasBaseUrl, lastSyncAt } = await chrome.storage.local.get(["canvasBaseUrl", "lastSyncAt"]);
  if (!manual && canvasBaseUrl && lastSyncAt && Date.now() - lastSyncAt < AUTO_GAP_MS) {
    return { ok: true, skipped: true };
  }
  if (!canvasBaseUrl) {
    return { ok: false, error: "Open a Canvas page first so Docket knows which school you're on." };
  }

  try {
    const courses = await fetchCourses(canvasBaseUrl);
    if (onClasses) {
      const first = await postSync({ baseUrl: canvasBaseUrl, courses, assignmentsByCourse: {} }, { manual: true, partial: true }).catch(() => null);
      onClasses(first);
    }
    const profile = await fetch(`${canvasBaseUrl}/api/v1/users/self/profile`, { credentials: "include" })
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null);
    // null = that request failed; Docket then leaves that course's data
    // untouched instead of treating it as empty.
    const assignmentsByCourse = {};
    const discussionsByCourse = {};
    await mapWithConcurrency(courses, COURSE_CONCURRENCY, async (c) => {
      const [a, d] = await Promise.allSettled([fetchAssignments(canvasBaseUrl, c.id), fetchDiscussions(canvasBaseUrl, c.id)]);
      assignmentsByCourse[c.id] = a.status === "fulfilled" ? a.value : null;
      discussionsByCourse[c.id] = d.status === "fulfilled" ? d.value : null;
    });
    const announcements = await fetchAnnouncements(canvasBaseUrl, courses.map((c) => c.id)).catch(() => null);
    const inbox = await fetchInbox(canvasBaseUrl).catch(() => null);
    const contexts = [...courses.map((c) => `course_${c.id}`), ...(profile?.id ? [`user_${profile.id}`] : [])];
    const calendarEvents = await fetchEvents(canvasBaseUrl, contexts).catch(() => null);

    const res = await postSync({
        baseUrl: canvasBaseUrl,
        courses,
        assignmentsByCourse,
        discussionsByCourse,
        announcements,
        profileEmail: profile?.primary_email ?? null,
        conversations: inbox ? inbox.conversations : null,
        conversationDetails: inbox ? inbox.details : null,
        calendarEvents,
      }, { manual });

    if (res.status === 401) {
      return { ok: false, needsLogin: true, error: "Log into Docket in this browser, then sync again." };
    }
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      return { ok: false, error: `Docket rejected the sync (${res.status}) ${text}`.trim() };
    }

    const data = await res.json();
    await chrome.storage.local.set({ lastSyncAt: Date.now(), lastSyncResult: data, lastSyncError: null });
    return { ok: true, data };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Sync failed";
    await chrome.storage.local.set({ lastSyncError: message });
    return { ok: false, error: message };
  }
}

/* Connect Canvas ------------------------------------------------------------
 * Docket asks (CONNECT_START, from docket-bridge.js) → open the student's
 * Canvas in a new tab → content.js shows the consent card there → on Allow
 * it makes a "Docket" key and sends it here (CONNECT_TOKEN) → this posts it
 * to Docket's /api/canvas/connect with the student's Docket session, tells
 * the Docket tab, and closes the Canvas tab. A school that blocks student
 * keys gets the session-based sync instead (CONNECT_BLOCKED). Pending
 * connects live in session storage, keyed by the Canvas tab's id. */

const PENDING = "docket-connect-pending";
// Schools the student has said Allow to in this browser. Reconnecting one
// of these (Docket's Reconnect button, renew: true) makes the fresh key in a
// background Canvas tab without asking again; any other school gets the card.
const ALLOWED = "docket-allowed-hosts";
async function allowedBefore(host) {
  const { [ALLOWED]: hosts } = await chrome.storage.local.get(ALLOWED);
  return Array.isArray(hosts) && hosts.includes(host);
}
async function rememberAllowed(host) {
  const { [ALLOWED]: hosts } = await chrome.storage.local.get(ALLOWED);
  const list = Array.isArray(hosts) ? hosts.filter((h) => h !== host) : [];
  await chrome.storage.local.set({ [ALLOWED]: [host, ...list].slice(0, 10) });
}
async function pendingAll() {
  const { [PENDING]: all } = await chrome.storage.session.get(PENDING);
  return all ?? {};
}
async function setPending(tabId, value) {
  const all = await pendingAll();
  if (value) all[tabId] = value; else delete all[tabId];
  await chrome.storage.session.set({ [PENDING]: all });
}
async function pendingByNonce(nonce) {
  const all = await pendingAll();
  const tabId = Object.keys(all).find((k) => all[k].nonce === nonce);
  return tabId ? { tabId: Number(tabId), ...all[tabId] } : null;
}

function tellDocket(p, event) {
  chrome.tabs.sendMessage(p.docketTabId, { type: "CONNECT_EVENT", id: p.id, event }).catch(() => {});
}

async function finish(p, event, { close = true } = {}) {
  await setPending(p.tabId, null);
  tellDocket(p, event);
  if (close) {
    chrome.tabs.update(p.docketTabId, { active: true }).catch(() => {});
    setTimeout(() => chrome.tabs.remove(p.tabId).catch(() => {}), event.stage === "done" ? 900 : 1800);
  }
}

const say = {
  "docket-login": "Log into Docket in this browser, then try again.",
  network: "Couldn't reach Docket. Check your connection and try again.",
};

async function startConnect(msg, sender) {
  const origin = sender.origin ?? (sender.url ? new URL(sender.url).origin : "");
  if (!DOCKET_ORIGINS.includes(origin) || !sender.tab?.id) return { stage: "error", reason: "origin", message: "Open Docket at docketplanner.me and try again." };
  const host = String(msg.host ?? "").toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "");
  if (!CANVAS_HOST.test(host)) return { stage: "error", reason: "unsupported-host", message: "The extension works with Canvas addresses ending in instructure.com." };
  await chrome.storage.local.set({ docketOrigin: origin });
  // One connect at a time: a second click replaces the first.
  const all = await pendingAll();
  for (const k of Object.keys(all)) if (all[k].docketTabId === sender.tab.id) { chrome.tabs.remove(Number(k)).catch(() => {}); delete all[k]; }
  await chrome.storage.session.set({ [PENDING]: all });
  // Logged out of Canvas? Many schools send that straight to their own
  // sign-in site (Google, Microsoft, a school portal), where this extension
  // can't show anything. So the tab starts on Docket's own "Log in to
  // Canvas" page, whose button goes to the school's log-in; once Canvas
  // lets them in, the Docket card asks there as usual.
  const signedIn = await canvasSignedIn(host);
  const url = signedIn === false ? chrome.runtime.getURL(`login.html?host=${encodeURIComponent(host)}`) : `https://${host}/`;
  // Reconnecting a school they already allowed, while logged in to Canvas:
  // nothing to ask, so the Canvas tab works in the background and the
  // student stays on Docket.
  const quiet = msg.renew === true && signedIn === true && (await allowedBefore(host));
  const tab = await chrome.tabs.create({ url, openerTabId: sender.tab.id, active: !quiet });
  const nonce = crypto.randomUUID();
  await setPending(tab.id, { nonce, id: msg.id, host, origin, docketTabId: sender.tab.id, at: Date.now(), renew: quiet });
  return { stage: signedIn === false ? "signin" : "opened" };
}

/** true / false, or null when Canvas didn't answer (then just open it). */
async function canvasSignedIn(host) {
  try {
    const r = await fetch(`https://${host}/api/v1/users/self`, { credentials: "include", headers: { Accept: "application/json" }, signal: AbortSignal.timeout(4000) });
    if (!r) return null;
    if (r.ok) return true;
    return r.status === 401 || r.status === 403 ? false : null;
  } catch {
    return null;
  }
}

async function sendToken(p, token, expires) {
  try {
    const res = await fetch(`${p.origin}/api/canvas/connect`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      // background: Docket saves the key and answers at once, then syncs.
      // (A long request here can outlive this service worker.)
      body: JSON.stringify({ baseUrl: p.host, token, background: true, ...(expires ? { expiresOn: expires } : {}) }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.status === 401) return { stage: "error", reason: "docket-login", message: say["docket-login"] };
    if (!res.ok) return { stage: "error", reason: "connect", message: data.error ?? "Docket couldn't use that Canvas key. Try again." };
    await rememberAllowed(p.host).catch(() => {});
    return { stage: "done", via: "token", data: { coursesFound: data.sync?.coursesFound ?? data.coursesFound ?? 0, assignmentsFound: data.sync?.assignmentsFound ?? 0 } };
  } catch {
    return { stage: "error", reason: "network", message: say.network };
  }
}

// Done as soon as Docket has the classes; the rest of the sync carries on.
async function sessionFallback(p) {
  await chrome.storage.local.set({ canvasBaseUrl: `https://${p.host}`, docketOrigin: p.origin });
  return new Promise((resolve) => {
    let early = false;
    const full = syncNow({
      manual: true,
      onClasses: (res) => {
        if (res && res.ok) { early = true; resolve({ stage: "done", via: "session", data: {} }); }
        else if (res && res.status === 401) { early = true; resolve({ stage: "error", reason: "docket-login", message: say["docket-login"] }); }
      },
    });
    full.then((r) => {
      if (early) return;
      if (r.ok) resolve({ stage: "done", via: "session", data: r.data ?? {} });
      else if (r.needsLogin) resolve({ stage: "error", reason: "docket-login", message: say["docket-login"] });
      else resolve({ stage: "error", reason: "session-sync", message: r.error ?? "Canvas didn't share your classes. Try again." });
    });
  });
}

chrome.tabs.onRemoved.addListener(async (tabId) => {
  const all = await pendingAll();
  const p = all[tabId];
  if (!p) return;
  await setPending(tabId, null);
  tellDocket(p, { stage: "error", reason: "closed", message: "The Canvas tab was closed before Docket connected." });
});

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  const reply = (fn) => { fn().then(sendResponse, () => sendResponse({ stage: "error", reason: "extension", message: "Something went wrong in the extension. Try again." })); return true; };
  switch (msg?.type) {
    case "CONNECT_START":
      return reply(() => startConnect(msg, sender));
    case "CONNECT_CANCEL":
      return reply(async () => {
        const all = await pendingAll();
        for (const k of Object.keys(all)) if (all[k].id === msg.id && all[k].docketTabId === sender.tab?.id) { await setPending(k, null); chrome.tabs.remove(Number(k)).catch(() => {}); }
        return { ok: true };
      });
    case "CONNECT_PENDING":
      return reply(async () => {
        const all = await pendingAll();
        const p = sender.tab?.id != null ? all[sender.tab.id] : null;
        if (!p || Date.now() - p.at > 15 * 60_000) return null;
        if (new URL(sender.url).host !== p.host) return null;
        return { nonce: p.nonce, renew: !!p.renew };
      });
    case "CONNECT_STAGE":
      return reply(async () => {
        const p = await pendingByNonce(msg.nonce);
        if (p && p.tabId === sender.tab?.id && ["signin", "ask", "allowed"].includes(msg.stage)) tellDocket(p, { stage: msg.stage });
        return { ok: true };
      });
    case "CONNECT_TOKEN":
    case "CONNECT_BLOCKED":
      return reply(async () => {
        const p = await pendingByNonce(msg.nonce);
        if (!p || p.tabId !== sender.tab?.id) return { ok: false, message: "This connect expired. Start again from Docket." };
        const event = msg.type === "CONNECT_TOKEN" ? await sendToken(p, msg.token, msg.expires) : await sessionFallback(p);
        // Either way the Canvas tab closes and Docket takes over: on a
        // failure the Docket page shows what went wrong and a Try again.
        await finish(p, event);
        return event.stage === "done" ? { ok: true } : { ok: false, message: event.message };
      });
    case "CONNECT_DECLINED":
      return reply(async () => {
        const p = await pendingByNonce(msg.nonce);
        if (p && p.tabId === sender.tab?.id) await finish(p, { stage: "error", reason: "declined", message: "You chose Not now in Canvas. Connect whenever you're ready." });
        return { ok: true };
      });
  }
  return legacy(msg, sender, sendResponse);
});

function legacy(message, sender, sendResponse) {
  if (message?.type === "CANVAS_DETECTED") {
    chrome.storage.local.set({ canvasBaseUrl: message.baseUrl }).then(async () => {
      // A tab Docket opened to connect: don't start a background sync there.
      const all = await pendingAll();
      if (sender.tab?.id != null && all[sender.tab.id]) return sendResponse({ ok: true, skipped: true });
      syncNow().then(sendResponse);
    });
    return true;
  }
  if (message?.type === "SYNC_NOW") {
    syncNow({ manual: true }).then(sendResponse);
    return true;
  }
  if (message?.type === "GET_STATUS") {
    chrome.storage.local.get(["canvasBaseUrl", "lastSyncAt", "lastSyncResult", "lastSyncError"]).then(sendResponse);
    return true;
  }
  return false;
}

chrome.runtime.onInstalled.addListener(async () => {
  chrome.alarms.create(SYNC_ALARM, { periodInMinutes: SYNC_EVERY_MINUTES });
  // Docket tabs that were open during install don't have the bridge yet:
  // add it now, so an onboarding page waiting for the extension continues
  // without a reload.
  const tabs = await chrome.tabs.query({ url: DOCKET_ORIGINS.map((o) => `${o}/*`) }).catch(() => []);
  for (const t of tabs) {
    if (t.id != null) chrome.scripting.executeScript({ target: { tabId: t.id }, files: ["docket-bridge.js"] }).catch(() => {});
  }
});

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === SYNC_ALARM) syncNow();
});
