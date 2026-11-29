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

async function syncNow({ manual = false } = {}) {
  const { canvasBaseUrl, lastSyncAt } = await chrome.storage.local.get(["canvasBaseUrl", "lastSyncAt"]);
  if (!manual && canvasBaseUrl && lastSyncAt && Date.now() - lastSyncAt < AUTO_GAP_MS) {
    return { ok: true, skipped: true };
  }
  if (!canvasBaseUrl) {
    return { ok: false, error: "Open a Canvas page first so Docket knows which school you're on." };
  }

  try {
    const courses = await fetchCourses(canvasBaseUrl);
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

    const res = await fetch(`${DOCKET_URL}/api/extension/sync`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json", "X-Docket-Sync": manual ? "manual" : "auto" },
      body: JSON.stringify({
        baseUrl: canvasBaseUrl,
        courses,
        assignmentsByCourse,
        discussionsByCourse,
        announcements,
        profileEmail: profile?.primary_email ?? null,
        conversations: inbox ? inbox.conversations : null,
        conversationDetails: inbox ? inbox.details : null,
        calendarEvents,
      }),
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
    syncNow({ manual: true }).then(sendResponse);
    return true;
  }
  if (message?.type === "GET_STATUS") {
    chrome.storage.local.get(["canvasBaseUrl", "lastSyncAt", "lastSyncResult", "lastSyncError"]).then(sendResponse);
    return true;
  }
  return false;
});

chrome.runtime.onInstalled.addListener(() => {
  chrome.alarms.create(SYNC_ALARM, { periodInMinutes: SYNC_EVERY_MINUTES });
});

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === SYNC_ALARM) syncNow();
});
