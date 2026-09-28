// Manifest V3 service worker. Does all the actual work: fetches courses +
// assignments from Canvas using the student's own ambient Canvas session
// (no token), then pushes the raw result to Docket's /api/extension/sync,
// authenticated the same way — with the student's existing Docket session
// cookie. Both fetches are cross-origin from this service worker's
// perspective, which is fine: a background service worker with
// host_permissions (see manifest.json) isn't bound by a page's CORS
// policy the way a content script is.

const DOCKET_URL = "https://docketplanner.me";
const SYNC_ALARM = "docket-periodic-sync";
const COURSE_CONCURRENCY = 4;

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

async function syncNow() {
  const { canvasBaseUrl } = await chrome.storage.local.get("canvasBaseUrl");
  if (!canvasBaseUrl) {
    return { ok: false, error: "Open a Canvas page first so Docket knows which school you're on." };
  }

  try {
    const courses = await fetchCourses(canvasBaseUrl);
    const profile = await fetch(`${canvasBaseUrl}/api/v1/users/self/profile`, { credentials: "include" })
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null);
    const assignmentsByCourse = {};
    await mapWithConcurrency(courses, COURSE_CONCURRENCY, async (c) => {
      try {
        assignmentsByCourse[c.id] = await fetchAssignments(canvasBaseUrl, c.id);
      } catch {
        assignmentsByCourse[c.id] = [];
      }
    });

    const res = await fetch(`${DOCKET_URL}/api/extension/sync`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ baseUrl: canvasBaseUrl, courses, assignmentsByCourse, profileEmail: profile?.primary_email ?? null }),
    });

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

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type === "CANVAS_DETECTED") {
    chrome.storage.local.set({ canvasBaseUrl: message.baseUrl }).then(() => syncNow().then(sendResponse));
    return true;
  }
  if (message?.type === "SYNC_NOW") {
    syncNow().then(sendResponse);
    return true;
  }
  if (message?.type === "GET_STATUS") {
    chrome.storage.local.get(["canvasBaseUrl", "lastSyncAt", "lastSyncResult", "lastSyncError"]).then(sendResponse);
    return true;
  }
  return false;
});

chrome.runtime.onInstalled.addListener(() => {
  chrome.alarms.create(SYNC_ALARM, { periodInMinutes: 15 });
});

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === SYNC_ALARM) syncNow();
});
