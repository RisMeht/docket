import { NextRequest, NextResponse } from "next/server";
import { requireUser, handleApiError, jsonError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";
import { classifyAssignment, needsCanvasSubmission } from "@/lib/status";
import { syncCanvasForUser } from "@/lib/canvas/sync";
import { markModuleItemDoneOnCanvas, unmarkModuleItemDoneOnCanvas } from "@/lib/canvas/module-completion";
import { syncAssignmentPlannerComplete } from "@/lib/canvas/planner-completion";
import { isAiConfigured, chatWithTools, AGENT_MODEL, type AgentMessage, type ToolDef } from "@/lib/ai";
import { resolveNaturalDate } from "@/lib/natural-date";
import { docketEventsEnabled, docketEventSchema } from "@/lib/docket-events";
import { hiddenEventsFromJson, titleKey } from "@/lib/hidden-events";
import { hideEvent, unhideEvent } from "@/lib/hidden-events-server";
import { CanvasActionError, commentOnAssignment, replyToThread } from "@/lib/canvas/inbox-actions";
import { isCanvasReadOnly } from "@/lib/canvas/read-only";
import { fetchUpcomingEvents } from "@/lib/google-calendar";
import { getGoogleAccessToken } from "@/lib/google-calendar-token";
import { fetchIcsEvents } from "@/lib/ics-calendar";
import { decryptSecret } from "@/lib/crypto";
import { ADMIN_EMAIL } from "@/lib/admin";
import { adminTablesReady, siteFlags } from "@/lib/admin-tables";
import type { User } from "@prisma/client";
import { DateTime } from "luxon";

export const maxDuration = 60;

type ClientAction =
  | { type: "navigate"; path: string }
  | { type: "appearance"; mode?: "light" | "dark"; scene?: string; accent?: string | null; still?: boolean }
  | { type: "ui"; target: "new-task" | "search" | "themes" | "plan-tomorrow" | "tour"; path?: string }
  | { type: "open_url"; url: string; title?: string };

const SCENE_IDS = ["classic", "ocean", "forest", "beach", "sunset", "aurora", "dragon", "sakura", "dino", "space", "racing", "synthwave", "city", "alpine", "reef", "rain", "garden"];

// Kept terse on purpose: the whole tool list is re-sent on every model
// round, so every word here is paid for many times over.
const fn = (name: string, description: string, properties: Record<string, unknown> = {}, required: string[] = []): ToolDef => ({
  type: "function",
  function: { name, description, parameters: { type: "object", properties, required } },
});
const ID = { type: "string" };

const TOOLS: ToolDef[] = [
  fn("list_assignments", "List assignments by status. The snapshot already has upcoming + missing; use this for other statuses or more items.", {
    status: { type: "string", enum: ["missing", "overdue", "due_today", "upcoming", "completed", "no_due_date", "all"] },
    limit: { type: "number" },
  }),
  fn("get_assignment", "One assignment's full details and instructions.", { assignmentId: ID }, ["assignmentId"]),
  fn("set_assignments_done", "Mark one or more assignments done / not done (Docket + Canvas planner; never submits).", {
    assignmentIds: { type: "array", items: ID },
    completed: { type: "boolean" },
  }, ["assignmentIds", "completed"]),
  fn("update_assignment", "Set priority, star, personal note, a reminder, its list, or hide it from missing alerts.", {
    assignmentId: ID,
    priority: { type: ["string", "null"], enum: ["low", "medium", "high", null] },
    starred: { type: "boolean" },
    personalNotes: { type: "string" },
    reminderText: { type: "string", description: "When to remind, verbatim ('tomorrow 7pm'), or 'none'." },
    hidden: { type: "boolean", description: "Hide from missing alerts and counts." },
    listId: { type: ["string", "null"] },
  }, ["assignmentId"]),
  fn("create_task", "Create a personal task. Pass dueAtText exactly as the student said it ('next friday 5pm').", {
    title: { type: "string" },
    dueAtText: { type: "string" },
    priority: { type: ["string", "null"], enum: ["low", "medium", "high", null] },
    description: { type: "string" },
  }, ["title"]),
  fn("update_task", "Edit, complete, reschedule, or delete a personal task.", {
    taskId: ID,
    title: { type: "string" },
    dueAtText: { type: "string", description: "Verbatim phrase, or 'none' to clear." },
    priority: { type: ["string", "null"], enum: ["low", "medium", "high", null] },
    completed: { type: "boolean" },
    starred: { type: "boolean" },
    description: { type: "string" },
    listId: { type: ["string", "null"] },
    delete: { type: "boolean" },
  }, ["taskId"]),
  fn("create_note", "Create a note, optionally in a course.", { title: { type: "string" }, body: { type: "string" }, courseId: ID }, ["title", "body"]),
  fn("update_note", "Edit, add to, pin, refile or delete a note.", {
    noteId: ID,
    title: { type: "string" },
    body: { type: "string", description: "Replaces the text." },
    append: { type: "string", description: "Adds to the end." },
    pinned: { type: "boolean" },
    courseId: { type: ["string", "null"] },
    delete: { type: "boolean" },
  }, ["noteId"]),
  fn("set_class_color", "Change a class's color (hex).", { courseId: ID, color: { type: "string" } }, ["courseId", "color"]),
  fn("get_course_overview", "Teachers, grade, syllabus text and contents of one course.", { courseId: ID }, ["courseId"]),
  fn("search", "Search assignments, notes, tasks, classes, events, announcements, discussions, messages, pages, files and modules. Handles several keywords and ranks direct links first; one search is usually enough.", {
    query: { type: "string" },
    limit: { type: "number", description: "Max results, 1 to 20. Defaults to 12." },
    course: { type: "string", description: "Optional: only this class (course id or code). Use it when the student names a teacher: their class is in the COURSES teachers." },
  }, ["query"]),
  fn("find_people", "Find teachers/TAs/classmates by name across courses.", { query: { type: "string" } }, ["query"]),
  fn("list_inbox", "The student's Inbox: announcements, discussions and Canvas messages from teachers, newest first, with any links in them. Optionally one course.", { courseId: ID, limit: { type: "number" } }),
  fn("open_item", "Open one specific thing on screen: an assignment, an Inbox item (announcement/message/discussion), a note or a class.", {
    kind: { type: "string", enum: ["assignment", "inbox", "note", "course"] },
    id: ID,
  }, ["kind", "id"]),
  fn("open_link", "Open a web link (Google Drive, a doc, a video...) that came from the student's Canvas data or an earlier reply, in a new tab.", {
    url: { type: "string" },
    title: { type: "string", description: "Short name for the link." },
  }, ["url"]),
  fn("list_calendar", "Everything on the student's calendar (Docket events, Google Calendar, linked calendars, Canvas events) between two dates. Each event has a key for hide_event.", {
    fromText: { type: "string", description: "Start, verbatim ('today', 'next monday'). Default today." },
    days: { type: "number", description: "How many days. Default 7, max 60." },
  }),
  fn("create_event", "Add an event to the student's Docket calendar. Pass times verbatim ('friday 1pm').", {
    title: { type: "string" },
    startText: { type: "string" },
    endText: { type: "string", description: "Verbatim end time, or omit for one hour." },
    allDay: { type: "boolean" },
    location: { type: "string" },
    notes: { type: "string" },
  }, ["title", "startText"]),
  fn("update_event", "Change or delete a Docket event (ids from list_calendar with source Docket).", {
    eventId: ID,
    title: { type: "string" },
    startText: { type: "string" },
    endText: { type: "string" },
    location: { type: "string" },
    notes: { type: "string" },
    delete: { type: "boolean" },
  }, ["eventId"]),
  fn("hide_event", "Remove a Google, Canvas or linked-calendar event from the Docket calendar (it stays in the original calendar). all=true removes every event with that name.", {
    key: { type: "string", description: "The event's key from list_calendar." },
    title: { type: "string" },
    source: { type: "string" },
    all: { type: "boolean" },
    undo: { type: "boolean", description: "Show it again instead." },
  }, ["key", "title", "source"]),
  fn("reply_to_message", "Reply to a teacher's Canvas Inbox message. First call without confirmed to get the draft shown to the student; only send (confirmed=true) after they say yes.", {
    threadId: ID,
    body: { type: "string" },
    confirmed: { type: "boolean" },
  }, ["threadId", "body"]),
  fn("comment_on_assignment", "Send a comment to the teacher on an assignment in Canvas. First call without confirmed to show the draft; only send (confirmed=true) after the student says yes.", {
    assignmentId: ID,
    text: { type: "string" },
    confirmed: { type: "boolean" },
  }, ["assignmentId", "text"]),
  fn("mark_inbox_read", "Mark Canvas Inbox messages read.", { threadIds: { type: "array", items: ID } }, ["threadIds"]),
  fn("get_grades", "Every class's current grade and the recently graded work with scores."),
  fn("manage_lists", "The student's custom lists (for tasks and assignments): list, create, rename or delete.", {
    action: { type: "string", enum: ["list", "create", "rename", "delete"] },
    listId: ID,
    name: { type: "string" },
  }, ["action"]),
  fn("update_settings", "Change account settings.", {
    emailNotifications: { type: "boolean" },
    weeklySummary: { type: "boolean" },
    timezone: { type: "string", description: "IANA name like America/Los_Angeles." },
    name: { type: "string" },
    canvasReadOnly: { type: "boolean", description: "Don't change anything on Canvas (for a second/test account)." },
  }),
  fn("report_bug", "Send a bug report or feedback to Docket's developer.", { message: { type: "string" } }, ["message"]),
  fn("open_page", "Open a page or window in Docket. Windows: plan_tomorrow, new_task, search, themes (scene/appearance picker), new_note, tour (the hands-on tutorial).", {
    page: {
      type: "string",
      enum: ["today", "everything", "done", "calendar", "missing", "inbox", "grades", "starred", "notes", "new_note", "insights", "settings", "settings_notifications", "settings_connections", "settings_workspaces", "settings_help", "course", "plan_tomorrow", "new_task", "search", "themes", "tour"],
    },
    courseId: ID,
    section: { type: "string", enum: ["assignments", "inbox", "modules", "pages", "syllabus", "people", "files"] },
  }, ["page"]),
  fn("sync_canvas", "Pull the latest from Canvas now."),
  fn("set_appearance", "Change how Docket looks: light/dark mode, background scene, accent color, or pause the moving background.", {
    mode: { type: "string", enum: ["light", "dark"] },
    scene: { type: "string", enum: SCENE_IDS, description: "dino = dinosaurs, space = galaxy." },
    accent: { type: ["string", "null"], description: "Hex like #ec4899; null resets." },
    still: { type: "boolean" },
  }),
  fn("get_weather", "Current weather + today's forecast. Omit location to use the student's region.", { location: { type: "string" } }),
];

interface ToolResult {
  result: unknown;
  actionSummary?: string;
  clientAction?: ClientAction;
}

function extractLinks(html: string | null): string[] {
  if (!html) return [];
  const hrefs = [...html.matchAll(/href="(https?:\/\/[^"]+)"/gi)].map((m) => m[1]);
  const bare = [...html.matchAll(/https?:\/\/[^\s"'<>]+/gi)].map((m) => m[0]);
  return [...new Set([...hrefs, ...bare])].slice(0, 5);
}

// WMO weather codes (used by Open-Meteo) — https://open-meteo.com/en/docs
const WEATHER_CODES: Record<number, string> = {
  0: "clear sky",
  1: "mainly clear",
  2: "partly cloudy",
  3: "overcast",
  45: "fog",
  48: "depositing rime fog",
  51: "light drizzle",
  53: "moderate drizzle",
  55: "dense drizzle",
  56: "light freezing drizzle",
  57: "dense freezing drizzle",
  61: "slight rain",
  63: "moderate rain",
  65: "heavy rain",
  66: "light freezing rain",
  67: "heavy freezing rain",
  71: "slight snow",
  73: "moderate snow",
  75: "heavy snow",
  77: "snow grains",
  80: "slight rain showers",
  81: "moderate rain showers",
  82: "violent rain showers",
  85: "slight snow showers",
  86: "heavy snow showers",
  95: "thunderstorm",
  96: "thunderstorm with slight hail",
  99: "thunderstorm with heavy hail",
};

/** Best-effort city guess from an IANA zone like "America/New_York" — a
 * fallback for "what's the weather" with no place named. Imperfect (zones
 * cover regions, not cities) but right often enough to be useful. */
function guessLocationFromTimezone(timezone: string): string {
  const city = timezone.split("/").pop() ?? timezone;
  return city.replace(/_/g, " ");
}

async function getWeather(locationInput: string | undefined, timezone: string): Promise<ToolResult> {
  const location = locationInput?.trim() || guessLocationFromTimezone(timezone);

  const geoRes = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(location)}&count=1`, {
    signal: AbortSignal.timeout(8_000),
  });
  if (!geoRes.ok) return { result: { error: "Couldn't look up that location" } };
  const geo = await geoRes.json();
  const place = geo?.results?.[0];
  if (!place) return { result: { error: `Couldn't find a place matching "${location}"` } };

  const forecastRes = await fetch(
    `https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}` +
      "&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m" +
      "&daily=temperature_2m_max,temperature_2m_min,weather_code" +
      "&temperature_unit=fahrenheit&wind_speed_unit=mph&timezone=auto&forecast_days=1",
    { signal: AbortSignal.timeout(8_000) }
  );
  if (!forecastRes.ok) return { result: { error: "Couldn't fetch the forecast" } };
  const forecast = await forecastRes.json();

  const placeName = [place.name, place.admin1, place.country].filter(Boolean).join(", ");
  return {
    result: {
      location: placeName,
      current: {
        temperatureF: Math.round(forecast.current.temperature_2m),
        condition: WEATHER_CODES[forecast.current.weather_code] ?? "unknown",
        humidityPct: forecast.current.relative_humidity_2m,
        windMph: Math.round(forecast.current.wind_speed_10m),
      },
      today: {
        highF: Math.round(forecast.daily.temperature_2m_max[0]),
        lowF: Math.round(forecast.daily.temperature_2m_min[0]),
        condition: WEATHER_CODES[forecast.daily.weather_code[0]] ?? "unknown",
      },
    },
  };
}

function plainText(html: string | null): string {
  return (html ?? "").replace(/<[^>]+>/g, " ").replace(/&nbsp;/gi, " ").replace(/&amp;/gi, "&").replace(/\s+/g, " ").trim();
}

const norm = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const SEARCH_STOP_WORDS = new Set(["the", "a", "an", "for", "to", "of", "in", "on", "and", "or", "is", "was", "where", "find", "look", "search", "link", "can", "you", "your", "my", "me", "please", "tell", "show", "get", "do", "does", "did", "how", "what", "which", "who", "about", "need", "should", "could", "would", "check", "anything", "any", "her", "his", "their"]);
function searchRank(query: string, ...parts: (string | null | undefined)[]): number {
  const normalize = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const q = normalize(query);
  const text = normalize(parts.filter(Boolean).join(" "));
  if (!q || !text) return 0;
  const title = normalize(parts[0] ?? "");
  if (text.includes(q)) return 120 + (title.includes(q) ? 55 : 0);
  const stem = (term: string) => term.endsWith("ies") && term.length > 4 ? `${term.slice(0, -3)}y` : term.endsWith("s") && term.length > 4 ? term.slice(0, -1) : term;
  const terms = [...new Set(q.split(" ").filter((term) => term.length > 1 && !SEARCH_STOP_WORDS.has(term)).map(stem))];
  if (!terms.length) return 0;
  const words = text.split(" ");
  const titleWords = title.split(" ");
  const found = terms.filter((term) => words.some((word) => word === term || word.startsWith(term)));
  // For names and topic searches, require every meaningful word to be backed
  // by the same Canvas record. Partial matches were returning a different
  // teacher's link when one generic word (like "tutorial") happened to match.
  if (found.length !== terms.length) return 0;
  const titleHits = terms.filter((term) => titleWords.some((word) => word === term || word.startsWith(term))).length;
  const directUrl = parts.some((part) => /https?:\/\//i.test(part ?? ""));
  return 70 + terms.length * 5 + titleHits * 12 + (directUrl ? 5 : 0);
}

/** Fallback when nothing matches every word: rank by how many of the
 * meaningful words a record has (at least half, and at least one in its
 * title or two overall). Results are marked partial so the model says so. */
function searchRankLoose(query: string, ...parts: (string | null | undefined)[]): number {
  const strict = searchRank(query, ...parts);
  if (strict) return strict;
  const normalize = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const stem = (term: string) => term.endsWith("ies") && term.length > 4 ? `${term.slice(0, -3)}y` : term.endsWith("s") && term.length > 4 ? term.slice(0, -1) : term;
  const terms = [...new Set(normalize(query).split(" ").filter((t) => t.length > 1 && !SEARCH_STOP_WORDS.has(t)).map(stem))];
  if (terms.length < 2) return 0;
  const words = normalize(parts.filter(Boolean).join(" ")).split(" ");
  const titleWords = normalize(parts[0] ?? "").split(" ");
  const hit = (list: string[], t: string) => list.some((w) => w === t || w.startsWith(t));
  const found = terms.filter((t) => hit(words, t)).length;
  const inTitle = terms.filter((t) => hit(titleWords, t)).length;
  if (found * 2 < terms.length || (inTitle === 0 && found < 2)) return 0;
  return 10 + Math.round((found / terms.length) * 40) + inTitle * 8;
}

type Ranker = typeof searchRank;

function preserveSearchSubjects(query: string, message: string): string {
  const ignored = new Set(["the", "a", "an", "my", "our", "their", "this", "that", "assignment", "assignments", "class", "course", "teacher", "link", "page", "resource", "tutorial", "announcement", "message", "mr", "mrs", "ms", "dr"]);
  const subjects = [...message.matchAll(/\b(?:for|from|by|with|about|regarding|named|called)\s+(?:the\s+|my\s+|mr\.?\s+|mrs\.?\s+|ms\.?\s+|dr\.?\s+)?([a-z][a-z'-]{2,})/gi)]
    .map((match) => match[1].toLowerCase())
    .filter((word) => !ignored.has(word));
  // A short reply ("william!", "the spanish one") is itself the subject.
  const bare = norm(message).split(" ").filter(Boolean);
  if (bare.length <= 3) subjects.push(...bare.filter((w) => w.length > 2 && !SEARCH_STOP_WORDS.has(w) && !ignored.has(w)));
  const current = new Set(query.toLowerCase().match(/[a-z0-9]+/g) ?? []);
  const missing = [...new Set(subjects)].filter((word) => !current.has(word));
  return missing.length ? `${query} ${missing.join(" ")}`.trim() : query;
}

function textSnippet(html: string | null, query: string, radius = 160): string {
  if (!html) return "";
  const text = plainText(html);
  const normalized = text.toLowerCase();
  const tokens = query.toLowerCase().split(/\s+/).filter((term) => term.length > 2 && !SEARCH_STOP_WORDS.has(term));
  const positions = [normalized.indexOf(query.toLowerCase()), ...tokens.map((term) => normalized.indexOf(term))].filter((idx) => idx >= 0);
  const idx = positions.length ? Math.min(...positions) : -1;
  if (idx === -1) return text.slice(0, radius);
  const start = Math.max(0, idx - radius / 2);
  return (start > 0 ? "…" : "") + text.slice(start, start + radius) + "…";
}

/** The student's own things that match: assignments, notes, tasks,
 * classes and calendar events, each with an id the model can open. */
async function searchMine(user: User, q: string, searchRank: Ranker) {
  const [assignments, notes, tasks, courses, events] = await Promise.all([
    prisma.assignment.findMany({
      where: { userId: user.id, deletedAt: null, course: { isActive: true, archived: false } },
      select: { id: true, name: true, description: true, dueAt: true, courseId: true, course: { select: { courseCode: true, name: true } } },
    }),
    prisma.note.findMany({ where: { userId: user.id }, select: { id: true, title: true, body: true } }),
    prisma.task.findMany({ where: { userId: user.id }, select: { id: true, title: true, description: true, completed: true } }),
    prisma.course.findMany({ where: { userId: user.id, isActive: true, archived: false }, select: { id: true, name: true, courseCode: true, syllabusBody: true } }),
    prisma.canvasEvent.findMany({ where: { userId: user.id, deletedAt: null }, select: { title: true, description: true, startAt: true, htmlUrl: true } }),
  ]);
  const when = (d: Date | null) => (d ? DateTime.fromJSDate(d).setZone(user.timezone).toFormat("EEE MMM d") : "");
  return [
    ...courses.flatMap((c) => {
      const classRank = searchRank(q, c.courseCode, c.name);
      const syllabusRank = searchRank(q, c.courseCode, c.name, plainText(c.syllabusBody));
      return [
        ...(classRank ? [{ type: "class", id: c.id, courseId: c.id, course: c.courseCode ?? c.name, title: c.name, snippet: "", links: [], url: null, rank: classRank }] : []),
        ...(!classRank && syllabusRank ? [{ type: "syllabus", id: c.id, courseId: c.id, course: c.courseCode ?? c.name, title: `${c.courseCode ?? c.name} syllabus`, snippet: textSnippet(c.syllabusBody, q, 120), links: extractLinks(c.syllabusBody), url: null, rank: syllabusRank }] : []),
      ];
    }),
    ...assignments
      .filter((x) => searchRank(q, x.name, x.course.courseCode, x.course.name, plainText(x.description)))
      .map((x) => ({ type: "assignment", id: x.id, courseId: x.courseId, course: x.course.courseCode ?? x.course.name, title: x.name, snippet: searchRank(q, x.name) ? when(x.dueAt) : textSnippet(x.description, q, 100), links: extractLinks(x.description), url: null, rank: searchRank(q, x.name, x.course.courseCode, x.course.name, plainText(x.description)) })),
    ...notes.filter((n) => searchRank(q, n.title, plainText(n.body))).map((n) => ({ type: "note", id: n.id, course: "", title: n.title, snippet: textSnippet(n.body, q, 100), links: extractLinks(n.body), url: null, rank: searchRank(q, n.title, plainText(n.body)) })),
    ...tasks.filter((t) => searchRank(q, t.title, plainText(t.description))).map((t) => ({ type: t.completed ? "task (done)" : "task", id: t.id, course: "", title: t.title, snippet: "", links: [], url: null, rank: searchRank(q, t.title, plainText(t.description)) })),
    ...events.filter((e) => searchRank(q, e.title, plainText(e.description))).map((e) => ({ type: "event", course: "", title: e.title, snippet: `${when(e.startAt)}${e.description ? ` · ${textSnippet(e.description, q, 100)}` : ""}`, links: [...extractLinks(e.description), ...(e.htmlUrl ? [e.htmlUrl] : [])], url: e.htmlUrl, rank: searchRank(q, e.title, plainText(e.description)) })),
  ];
}

type SearchOpts = {
  /** Only this class's things. */
  courseId?: string;
  /** Words (people's names) every match must contain somewhere, so a
   * near-miss can never swap in a different teacher. */
  mustHave?: string[];
};

async function runSearch(user: User, query: string, q: string, limit: number, baseRank: Ranker, opts: SearchOpts = {}) {
  const mustHave = opts.mustHave ?? [];
  const searchRank: Ranker = mustHave.length
    ? (qq, ...parts) => {
        const hay = ` ${norm(parts.filter(Boolean).join(" "))} `;
        return mustHave.every((t) => hay.includes(` ${t}`)) ? baseRank(qq, ...parts) : 0;
      }
    : baseRank;
  const when = (d: Date | null) => (d ? DateTime.fromJSDate(d).setZone(user.timezone).toFormat("EEE MMM d") : undefined);
  const [mine, topics, pages, files, modules, threads] = await Promise.all([
    searchMine(user, q, searchRank),
    prisma.discussionTopic.findMany({ where: { userId: user.id, deletedAt: null }, include: { course: true } }),
    prisma.coursePage.findMany({ where: { userId: user.id, deletedAt: null }, include: { course: true } }),
    prisma.courseFile.findMany({ where: { userId: user.id, deletedAt: null }, include: { course: true } }),
    prisma.courseModule.findMany({ where: { userId: user.id, deletedAt: null }, include: { course: true } }),
    prisma.canvasConversation.findMany({ where: { userId: user.id, deletedAt: null }, include: { course: true } }),
  ]);

  type Match = { type: string; id?: string; courseId?: string | null; course: string; title: string; by?: string | null; from?: string; posted?: string; snippet: string; links: string[]; url: string | null; rank?: number; partial?: boolean };
  let matches: Match[] = [...mine];

  for (const t of topics) {
    const rank = searchRank(query, t.title, t.course.courseCode, t.course.name, t.authorName, plainText(t.message));
    if (!rank) continue;
    matches.push({
      type: t.isAnnouncement ? "announcement" : "discussion",
      id: t.id,
      courseId: t.courseId,
      course: t.course.courseCode ?? t.course.name,
      title: t.title,
      by: t.authorName,
      posted: when(t.postedAt),
      snippet: textSnippet(t.message, query),
      links: extractLinks(t.message),
      url: t.htmlUrl,
      rank,
    });
  }
  for (const t of threads) {
    let messages: { body: string }[] = [];
    try { messages = JSON.parse(t.messagesJson) as { body: string }[]; } catch { /* Search older records by their preview. */ }
    const body = messages.map((m) => m.body).join("\n") || (t.preview ?? "");
    const rank = searchRank(query, t.subject, t.course?.courseCode, t.course?.name, t.contextName, t.participants, plainText(body));
    if (!rank) continue;
    matches.push({
      type: "inbox message",
      id: t.id,
      courseId: t.courseId,
      from: (() => {
        try {
          return (JSON.parse(t.participants) as string[]).slice(0, 3).join(", ");
        } catch {
          return undefined;
        }
      })(),
      course: t.course?.courseCode ?? t.course?.name ?? t.contextName ?? "",
      title: t.subject,
      snippet: textSnippet(body, query),
      links: extractLinks(body),
      url: null,
      rank,
    });
  }
  for (const p of pages) {
    const rank = searchRank(query, p.title, p.course.courseCode, p.course.name, plainText(p.body));
    if (!rank) continue;
    matches.push({
      type: "page",
      id: p.id,
      courseId: p.courseId,
      course: p.course.courseCode ?? p.course.name,
      title: p.title,
      snippet: textSnippet(p.body, query),
      links: extractLinks(p.body),
      url: p.htmlUrl,
      rank,
    });
  }
  for (const f of files) {
    const rank = searchRank(query, f.displayName, f.course.courseCode, f.course.name);
    if (!rank) continue;
    matches.push({
      type: "file",
      id: f.id,
      courseId: f.courseId,
      course: f.course.courseCode ?? f.course.name,
      title: f.displayName,
      snippet: "",
      links: [f.url],
      url: f.url,
      rank: rank + 5,
    });
  }
  for (const m of modules) {
    const items = JSON.parse(m.itemsJson) as { title: string; htmlUrl: string | null }[];
    const nameRank = searchRank(query, m.name, m.course.courseCode, m.course.name);
    const itemMatches = items.map((item) => ({ item, rank: searchRank(query, item.title, m.name, m.course.courseCode, m.course.name) })).filter((x) => x.rank > 0);
    if (nameRank && itemMatches.length === 0) {
      matches.push({ type: "module", id: m.id, courseId: m.courseId, course: m.course.courseCode ?? m.course.name, title: m.name, snippet: "", links: [], url: null, rank: nameRank });
    }
    for (const { item: i, rank } of itemMatches) {
      matches.push({
        type: "module item",
        id: m.id,
        courseId: m.courseId,
        course: m.course.courseCode ?? m.course.name,
        title: `${m.name} → ${i.title}`,
        snippet: "",
        links: i.htmlUrl ? [i.htmlUrl] : [],
        url: i.htmlUrl,
        rank,
      });
    }
  }

  if (opts.courseId) matches = matches.filter((m) => m.courseId === opts.courseId);
  matches.sort((a, b) => (b.rank ?? 0) - (a.rank ?? 0) || a.title.localeCompare(b.title));
  const ranked = matches.slice(0, limit).map((match) => {
    match.rank = undefined;
    return match;
  });
  return { matches: ranked, totalMatching: matches.length };
}

/** Every calendar source merged for a date range, minus events the student
 * removed from Docket. Google and linked calendars are fetched live. */
async function calendarRange(user: User, from: DateTime, to: DateTime) {
  const tz = user.timezone;
  const fmt = (d: Date | string | null | undefined, allDay?: boolean) => {
    if (!d) return null;
    const dt = (typeof d === "string" ? DateTime.fromISO(d) : DateTime.fromJSDate(d)).setZone(tz);
    return allDay ? dt.toFormat("ccc LLL d") + " (all day)" : dt.toFormat("ccc LLL d, h:mm a");
  };
  const inRange = (d: Date | string | null | undefined) => {
    if (!d) return false;
    const t = typeof d === "string" ? Date.parse(d) : d.getTime();
    return t >= from.toMillis() && t < to.toMillis();
  };
  const hidden = new Set(hiddenEventsFromJson(user.workspaceEmoji).map((h) => h.key));
  const visible = (key: string, source: string, title: string) => !hidden.has(key) && !hidden.has(titleKey(source, title));
  type Ev = { key: string; source: string; title: string; start: string | null; end: string | null; location?: string | null; id?: string; t?: number };
  const ms = (d: Date | string | null | undefined) => (d ? (typeof d === "string" ? Date.parse(d) : d.getTime()) : 0);
  const out: Ev[] = [];

  const [docket, canvas, ics, googleToken] = await Promise.all([
    docketEventsEnabled().then((on) => (on ? prisma.docketEvent.findMany({ where: { userId: user.id, startAt: { lt: to.toJSDate() }, endAt: { gte: from.toJSDate() } }, orderBy: { startAt: "asc" } }) : [])),
    prisma.canvasEvent.findMany({ where: { userId: user.id, deletedAt: null, startAt: { gte: from.toJSDate(), lt: to.toJSDate() } }, include: { course: { select: { courseCode: true } } }, orderBy: { startAt: "asc" } }),
    prisma.icsCalendarConnection.findMany({ where: { userId: user.id } }),
    getGoogleAccessToken(user.id).catch(() => null),
  ]);
  for (const e of docket) out.push({ key: `d:${e.id}`, id: e.id, source: "Docket", title: e.title, start: fmt(e.startAt, e.allDay), end: e.allDay ? null : fmt(e.endAt), location: e.location, t: ms(e.startAt) });
  for (const e of canvas) {
    const source = e.course?.courseCode ?? e.contextName ?? "Canvas";
    if (visible(`c:${e.id}`, source, e.title)) out.push({ key: `c:${e.id}`, source, title: e.title, start: fmt(e.startAt, e.allDay), end: e.allDay ? null : fmt(e.endAt), location: e.location, t: ms(e.startAt) });
  }
  const [google, feeds] = await Promise.all([
    googleToken ? fetchUpcomingEvents(googleToken, Math.ceil(to.diffNow("days").days) + 1, Math.max(0, Math.ceil(-from.diffNow("days").days)) + 1).catch(() => []) : Promise.resolve([]),
    Promise.all(ics.map((c) => fetchIcsEvents(decryptSecret(c.icsUrl)).then((evs) => evs.map((e) => ({ ...e, label: c.label }))).catch(() => []))),
  ]);
  for (const e of google) {
    const source = e.calendar || "Google Calendar";
    if (inRange(e.start) && visible(`g:${e.id}`, source, e.title)) out.push({ key: `g:${e.id}`, source, title: e.title, start: fmt(e.start, e.allDay), end: e.allDay ? null : fmt(e.end), location: e.location, t: ms(e.start) });
  }
  for (const e of feeds.flat()) {
    if (inRange(e.start) && visible(`i:${e.id}`, e.label, e.title)) out.push({ key: `i:${e.id}`, source: e.label, title: e.title, start: fmt(e.start, e.allDay), end: e.allDay ? null : fmt(e.end), location: e.location, t: ms(e.start) });
  }
  out.sort((a, b) => (a.t ?? 0) - (b.t ?? 0));
  return { from: from.toFormat("ccc LLL d"), to: to.minus({ days: 1 }).toFormat("ccc LLL d"), events: out.slice(0, 80).map((e) => ({ ...e, t: undefined })), total: out.length };
}

/** A link may only be opened if it really appears in the student's own
 * Canvas data, so the model can't invent one. */
async function linkIsFromStudentData(user: User, url: string): Promise<boolean> {
  const has = { contains: url };
  const hits = await Promise.all([
    prisma.discussionTopic.count({ where: { userId: user.id, message: has } }),
    prisma.canvasConversation.count({ where: { userId: user.id, messagesJson: has } }),
    prisma.coursePage.count({ where: { userId: user.id, body: has } }),
    prisma.courseFile.count({ where: { userId: user.id, url } }),
    prisma.courseModule.count({ where: { userId: user.id, itemsJson: has } }),
    prisma.course.count({ where: { userId: user.id, syllabusBody: has } }),
    prisma.assignment.count({ where: { userId: user.id, OR: [{ description: has }, { htmlUrl: url }] } }),
    prisma.canvasEvent.count({ where: { userId: user.id, OR: [{ description: has }, { htmlUrl: url }] } }),
    prisma.note.count({ where: { userId: user.id, body: has } }),
  ]);
  return hits.some((n) => n > 0);
}

async function setAssignmentDone(user: User, id: string, completed: boolean): Promise<string | null> {
  const existing = await prisma.assignment.findUnique({ where: { id } });
  if (!existing || existing.userId !== user.id) return null;
  await prisma.assignment.update({
    where: { id },
    data: {
      completedOverride: completed,
      completedAt: completed ? new Date() : null,
      ...(completed ? { priority: null, starred: false } : {}),
    },
  });

  // Mirror onto Canvas the same way the web app's checkbox does — see
  // the PATCH /api/assignments/[id] route for the full rationale.
  if (
    completed &&
    !needsCanvasSubmission({
      dueAt: existing.dueAt,
      submissionTypes: JSON.parse(existing.submissionTypes) as string[],
      submissionStatus: existing.submissionStatus,
      excused: existing.excused,
      missingFlag: existing.missingFlag,
      completedOverride: existing.completedOverride,
    })
  ) {
    try {
      await markModuleItemDoneOnCanvas(user.id, existing.courseId, existing.canvasId);
    } catch {
      // best-effort
    }
  } else if (!completed) {
    try {
      await unmarkModuleItemDoneOnCanvas(user.id, existing.courseId, existing.canvasId);
    } catch {
      // best-effort
    }
  }
  try {
    await syncAssignmentPlannerComplete(user.id, existing.canvasId, completed);
  } catch {
    // best-effort
  }

  return existing.name;
}

async function runTool(user: User, name: string, args: Record<string, unknown>): Promise<ToolResult> {
  switch (name) {
    case "find_people": {
      const query = String(args.query ?? "").trim();
      if (!query) return { result: { error: "query is required" } };
      const people = await prisma.coursePerson.findMany({
        where: { userId: user.id, deletedAt: null, course: { isActive: true, archived: false } },
        include: { course: true },
      });
      const q = query.toLowerCase();
      const matches = people
        .filter((p) => p.name.toLowerCase().includes(q))
        .slice(0, 20)
        .map((p) => ({
          name: p.name,
          role: p.role,
          course: { id: p.course.id, name: p.course.name, courseCode: p.course.courseCode },
        }));
      return { result: { matches } };
    }
    case "search": {
      const query = String(args.query ?? "").trim();
      if (!query) return { result: { error: "query is required" } };
      const limit = typeof args.limit === "number" ? Math.min(Math.max(Math.floor(args.limit), 1), 20) : 12;
      const q = query.toLowerCase();
      const courses = await prisma.course.findMany({ where: { userId: user.id, isActive: true, archived: false }, select: { id: true, courseCode: true, name: true } });
      const wanted = typeof args.course === "string" ? norm(args.course) : "";
      const courseId = wanted ? courses.find((c) => c.id === args.course || norm(c.courseCode ?? "") === wanted || norm(c.name) === wanted || norm(c.courseCode ?? "").startsWith(wanted))?.id : undefined;

      const strict = await runSearch(user, query, q, limit, searchRank, { courseId });
      if (strict.totalMatching > 0) return { result: strict };

      // Names in the query (a teacher, a classmate) are hard requirements:
      // a near-miss from a different person is never offered as theirs.
      const people = await prisma.coursePerson.findMany({ where: { userId: user.id, deletedAt: null }, select: { name: true, role: true, courseId: true } });
      const terms = norm(query).split(" ").filter((t) => t.length > 2 && !SEARCH_STOP_WORDS.has(t));
      const personTerms = terms.filter((t) => people.some((pp) => norm(pp.name).split(" ").includes(t)));

      const loose = await runSearch(user, query, q, limit, searchRankLoose, { courseId, mustHave: personTerms });
      if (loose.totalMatching) {
        return {
          result: {
            ...loose,
            matches: loose.matches.map((m) => ({ ...m, partial: true })),
            note: "Nothing matched every word; these share some of them. Say they're the closest matches, not exactly what was asked.",
          },
        };
      }
      if (personTerms.length) {
        // Look in that person's class instead: the topic words only.
        const topic = terms.filter((t) => !personTerms.includes(t)).join(" ");
        const staff = people.filter((pp) => pp.role !== "student" && personTerms.some((t) => norm(pp.name).split(" ").includes(t)));
        const name = staff[0]?.name ?? personTerms.join(" ");
        const theirCourses = [...new Set(staff.map((pp) => pp.courseId))];
        if (topic && theirCourses.length) {
          const found = (await Promise.all(theirCourses.map((cid) => runSearch(user, topic, topic.toLowerCase(), limit, searchRank, { courseId: cid })))).flatMap((r) => r.matches);
          if (found.length) {
            return { result: { matches: found.slice(0, limit), note: `Nothing names ${name} directly. These are from ${name}'s class and match "${topic}". Say that's where they're from.` } };
          }
        }
        return { result: { matches: [], note: `Nothing from ${name}${topic ? ` about "${topic}"` : ""}. Say you couldn't find it. Don't offer someone else's post as theirs; you can mention another person's only as "there's one from <them>".` } };
      }
      return { result: loose };
    }
    case "get_course_overview": {
      const courseId = String(args.courseId ?? "");
      const course = await prisma.course.findUnique({ where: { id: courseId } });
      if (!course || course.userId !== user.id) return { result: { error: "Course not found" } };

      const [people, pages, files, modules, announcementCount] = await Promise.all([
        prisma.coursePerson.findMany({ where: { userId: user.id, courseId, deletedAt: null } }),
        prisma.coursePage.findMany({ where: { userId: user.id, courseId, deletedAt: null }, select: { title: true } }),
        prisma.courseFile.findMany({ where: { userId: user.id, courseId, deletedAt: null }, select: { displayName: true } }),
        prisma.courseModule.findMany({ where: { userId: user.id, courseId, deletedAt: null }, select: { name: true } }),
        prisma.discussionTopic.count({ where: { userId: user.id, courseId, deletedAt: null, isAnnouncement: true } }),
      ]);

      return {
        result: {
          id: course.id,
          name: course.name,
          courseCode: course.courseCode,
          term: course.term,
          currentGrade: course.currentGrade,
          currentScore: course.currentScore,
          teachers: people.filter((p) => p.role === "teacher").map((p) => p.name),
          tas: people.filter((p) => p.role === "ta").map((p) => p.name),
          rosterSize: people.length,
          hasSyllabus: Boolean(course.syllabusBody),
          syllabus: course.syllabusBody ? course.syllabusBody.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 4000) : null,
          modules: modules.map((m) => m.name),
          pages: pages.map((p) => p.title),
          files: files.map((f) => f.displayName),
          announcementCount,
        },
      };
    }
    case "set_assignments_done": {
      const ids = Array.isArray(args.assignmentIds) ? args.assignmentIds.map(String).slice(0, 50) : [];
      const completed = Boolean(args.completed);
      const names: string[] = [];
      for (const id of ids) {
        const name = await setAssignmentDone(user, id, completed);
        if (name) names.push(name);
      }
      if (names.length === 0) return { result: { error: "Assignment not found" } };
      const label = names.length === 1 ? `"${names[0]}"` : `${names.length} assignments`;
      return { result: { ok: true, updated: names }, actionSummary: `Marked ${label} as ${completed ? "done" : "not done"}` };
    }
    case "update_assignment": {
      const id = String(args.assignmentId ?? "");
      const existing = await prisma.assignment.findUnique({ where: { id } });
      if (!existing || existing.userId !== user.id) return { result: { error: "Assignment not found" } };
      const data: { priority?: string | null; starred?: boolean; personalNotes?: string; reminderAt?: Date | null; hidden?: boolean; listId?: string | null } = {};
      if ("priority" in args) data.priority = args.priority === "low" || args.priority === "medium" || args.priority === "high" ? args.priority : null;
      if (typeof args.starred === "boolean") data.starred = args.starred;
      if (typeof args.personalNotes === "string") data.personalNotes = args.personalNotes;
      if (typeof args.hidden === "boolean") data.hidden = args.hidden;
      if (typeof args.reminderText === "string") {
        const iso = args.reminderText.trim().toLowerCase() === "none" ? null : resolveNaturalDate(args.reminderText, new Date().toISOString(), user.timezone);
        if (args.reminderText.trim().toLowerCase() !== "none" && !iso) return { result: { error: `Couldn't read "${args.reminderText}" as a time` } };
        data.reminderAt = iso ? new Date(iso) : null;
      }
      if ("listId" in args) {
        const listId = typeof args.listId === "string" ? args.listId : null;
        if (listId && !(await prisma.list.findFirst({ where: { id: listId, userId: user.id } }))) return { result: { error: "List not found" } };
        data.listId = listId;
      }
      await prisma.assignment.update({ where: { id }, data });
      return { result: { ok: true }, actionSummary: `Updated "${existing.name}"` };
    }
    case "update_task": {
      const id = String(args.taskId ?? "");
      const existing = await prisma.task.findUnique({ where: { id } });
      if (!existing || existing.userId !== user.id) return { result: { error: "Task not found" } };
      if (args.delete === true) {
        await prisma.task.delete({ where: { id } });
        return { result: { ok: true }, actionSummary: `Deleted "${existing.title}"` };
      }
      const data: { title?: string; dueAt?: Date | null; priority?: string | null; completed?: boolean; completedAt?: Date | null; starred?: boolean; description?: string; listId?: string | null } = {};
      if (typeof args.title === "string" && args.title.trim()) data.title = args.title.trim();
      if (typeof args.starred === "boolean") data.starred = args.starred;
      if (typeof args.description === "string") data.description = args.description;
      if ("listId" in args) {
        const listId = typeof args.listId === "string" ? args.listId : null;
        if (listId && !(await prisma.list.findFirst({ where: { id: listId, userId: user.id } }))) return { result: { error: "List not found" } };
        data.listId = listId;
      }
      if (typeof args.dueAtText === "string") {
        const iso = args.dueAtText.trim().toLowerCase() === "none" ? null : resolveNaturalDate(args.dueAtText, new Date().toISOString(), user.timezone);
        data.dueAt = iso ? new Date(iso) : null;
      }
      if ("priority" in args) data.priority = args.priority === "low" || args.priority === "medium" || args.priority === "high" ? args.priority : null;
      if (typeof args.completed === "boolean") {
        data.completed = args.completed;
        data.completedAt = args.completed ? new Date() : null;
      }
      await prisma.task.update({ where: { id }, data });
      return { result: { ok: true, dueAt: data.dueAt }, actionSummary: `Updated "${data.title ?? existing.title}"` };
    }
    case "list_inbox": {
      const courseId = typeof args.courseId === "string" ? args.courseId : undefined;
      const limit = typeof args.limit === "number" ? Math.min(Math.max(args.limit, 1), 20) : 10;
      const [topics, threads] = await Promise.all([
        prisma.discussionTopic.findMany({
          where: { userId: user.id, deletedAt: null, ...(courseId ? { courseId } : { course: { isActive: true, archived: false } }) },
          include: { course: { select: { courseCode: true, name: true } } },
          orderBy: { postedAt: "desc" },
          take: limit,
        }),
        prisma.canvasConversation.findMany({
          where: { userId: user.id, deletedAt: null, ...(courseId ? { courseId } : { course: { isActive: true, archived: false } }) },
          include: { course: { select: { courseCode: true, name: true } } },
          orderBy: { lastMessageAt: "desc" },
          take: limit,
        }),
      ]);
      const plain = (h: string | null) => (h ?? "").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
      const items = [
        ...topics.map((t) => ({
          id: t.id,
          kind: t.isAnnouncement ? "announcement" : "discussion",
          title: t.title,
          from: t.authorName,
          course: t.course.courseCode ?? t.course.name,
          at: t.postedAt,
          text: plain(t.message).slice(0, 500),
          links: extractLinks(t.message),
          canvasUrl: t.htmlUrl,
        })),
        ...threads.map((t) => {
          const msgs = JSON.parse(t.messagesJson) as { author: string; body: string }[];
          const last = msgs.at(-1);
          const body = last?.body ?? t.preview ?? "";
          return {
            id: t.id,
            kind: "message",
            title: t.subject,
            from: last?.author ?? (JSON.parse(t.participants) as string[])[0] ?? null,
            course: t.course?.courseCode ?? t.course?.name ?? t.contextName,
            at: t.lastMessageAt,
            unread: t.workflowState === "unread",
            text: body.slice(0, 500),
            links: extractLinks(body),
            canvasUrl: null as string | null,
          };
        }),
      ]
        .sort((x, y) => (y.at?.getTime() ?? 0) - (x.at?.getTime() ?? 0))
        .slice(0, limit);
      return { result: { items } };
    }
    case "open_item": {
      const id = String(args.id ?? "");
      if (args.kind === "assignment") {
        const a = await prisma.assignment.findUnique({ where: { id } });
        if (!a || a.userId !== user.id) return { result: { error: "Assignment not found" } };
        return { result: { ok: true }, actionSummary: `Opened "${a.name}"`, clientAction: { type: "navigate", path: `?assignment=${id}` } };
      }
      if (args.kind === "note") {
        const n = await prisma.note.findUnique({ where: { id } });
        if (!n || n.userId !== user.id) return { result: { error: "Note not found" } };
        return { result: { ok: true }, actionSummary: `Opened "${n.title}"`, clientAction: { type: "navigate", path: `/notes?note=${id}` } };
      }
      if (args.kind === "course") {
        const c = await prisma.course.findUnique({ where: { id } });
        if (!c || c.userId !== user.id) return { result: { error: "Class not found" } };
        return { result: { ok: true }, actionSummary: `Opened ${c.courseCode ?? c.name}`, clientAction: { type: "navigate", path: `/courses/${id}` } };
      }
      const topic = await prisma.discussionTopic.findUnique({ where: { id } });
      const thread = topic ? null : await prisma.canvasConversation.findUnique({ where: { id } });
      const owner = topic?.userId ?? thread?.userId;
      if (!owner || owner !== user.id) return { result: { error: "Inbox item not found" } };
      return { result: { ok: true }, actionSummary: `Opened "${topic?.title ?? thread?.subject}"`, clientAction: { type: "navigate", path: `/inbox?item=${id}` } };
    }
    case "open_link": {
      const url = String(args.url ?? "").trim();
      if (!/^https?:\/\//i.test(url)) return { result: { error: "Not a web link" } };
      if (!(await linkIsFromStudentData(user, url))) {
        return { result: { error: "That link isn't in the student's Canvas data. Search for it first and only open links that search returned." } };
      }
      const title = String(args.title ?? "").trim().slice(0, 80) || undefined;
      return { result: { ok: true }, actionSummary: `Opened ${title ?? "the link"}`, clientAction: { type: "open_url", url, title } };
    }
    case "list_events":
    case "list_calendar": {
      const fromIso = typeof args.fromText === "string" && args.fromText.trim() ? resolveNaturalDate(args.fromText, new Date().toISOString(), user.timezone) : null;
      const from = (fromIso ? DateTime.fromISO(fromIso) : DateTime.now()).setZone(user.timezone).startOf("day");
      const days = typeof args.days === "number" ? Math.min(Math.max(Math.round(args.days), 1), 60) : 7;
      return { result: await calendarRange(user, from, from.plus({ days })) };
    }
    case "create_event":
    case "update_event": {
      if (!(await docketEventsEnabled())) return { result: { error: "Calendar events aren't turned on yet." } };
      const now = new Date().toISOString();
      const when = (text: unknown) => (typeof text === "string" && text.trim() ? resolveNaturalDate(text, now, user.timezone) : null);
      if (name === "update_event") {
        const id = String(args.eventId ?? "");
        const existing = await prisma.docketEvent.findFirst({ where: { id, userId: user.id } });
        if (!existing) return { result: { error: "Event not found (only Docket events can be edited; use hide_event for others)" } };
        if (args.delete === true) {
          await prisma.docketEvent.delete({ where: { id } });
          return { result: { ok: true }, actionSummary: `Deleted "${existing.title}"` };
        }
        const start = when(args.startText);
        const end = when(args.endText);
        const startAt = start ? new Date(start) : existing.startAt;
        const endAt = end ? new Date(end) : start ? new Date(startAt.getTime() + (existing.endAt.getTime() - existing.startAt.getTime())) : existing.endAt;
        const parsed = docketEventSchema.safeParse({
          title: typeof args.title === "string" ? args.title : existing.title,
          startAt,
          endAt,
          allDay: existing.allDay,
          location: typeof args.location === "string" ? args.location : existing.location,
          notes: typeof args.notes === "string" ? args.notes : existing.notes,
          color: existing.color,
        });
        if (!parsed.success) return { result: { error: parsed.error.issues[0]?.message ?? "Invalid event" } };
        await prisma.docketEvent.update({ where: { id }, data: parsed.data });
        return { result: { ok: true, startAt: parsed.data.startAt, endAt: parsed.data.endAt }, actionSummary: `Updated "${parsed.data.title}"` };
      }
      const start = when(args.startText);
      if (!start) return { result: { error: `Couldn't read "${String(args.startText ?? "")}" as a date. Ask when.` } };
      const allDay = args.allDay === true;
      const startAt = allDay ? DateTime.fromISO(start).setZone(user.timezone).startOf("day") : DateTime.fromISO(start).setZone(user.timezone);
      const endIso = when(args.endText);
      const endAt = allDay ? startAt.endOf("day") : endIso ? DateTime.fromISO(endIso).setZone(user.timezone) : startAt.plus({ hours: 1 });
      const parsed = docketEventSchema.safeParse({
        title: args.title,
        startAt: startAt.toJSDate(),
        endAt: (endAt < startAt ? startAt.plus({ hours: 1 }) : endAt).toJSDate(),
        allDay,
        location: typeof args.location === "string" ? args.location : null,
        notes: typeof args.notes === "string" ? args.notes : null,
      });
      if (!parsed.success) return { result: { error: parsed.error.issues[0]?.message ?? "Invalid event" } };
      const event = await prisma.docketEvent.create({ data: { ...parsed.data, userId: user.id } });
      return {
        result: { ok: true, id: event.id, startAt: startAt.toFormat("ccc LLL d, h:mm a"), allDay },
        actionSummary: `Added "${event.title}" to your calendar`,
      };
    }
    case "hide_event": {
      const key = String(args.key ?? "");
      const title = String(args.title ?? "");
      const source = String(args.source ?? "");
      if (!/^[gic]:/.test(key)) return { result: { error: "Only Google, Canvas or linked-calendar events can be hidden. Docket events can be deleted with update_event." } };
      const k = args.all === true ? titleKey(source, title) : key;
      if (args.undo === true) {
        await unhideEvent(user.id, k);
        return { result: { ok: true }, actionSummary: `Brought back "${title}"` };
      }
      await hideEvent(user.id, { key: k, title, source });
      return { result: { ok: true, stillInOriginalCalendar: true }, actionSummary: args.all === true ? `Removed every "${title}" from your Docket calendar` : `Removed "${title}" from your Docket calendar` };
    }
    case "reply_to_message":
    case "comment_on_assignment": {
      const isReply = name === "reply_to_message";
      const text = String((isReply ? args.body : args.text) ?? "").trim();
      if (!text) return { result: { error: "Nothing to send" } };
      if (await isCanvasReadOnly(user.id)) return { result: { error: "This account is set to not change anything on Canvas (Settings → Connections)." } };
      if (args.confirmed !== true) {
        return { result: { draft: text, sent: false, note: "Not sent. Show the student this exact draft and ask if you should send it. Send only after they say yes, with confirmed=true." } };
      }
      try {
        if (isReply) {
          const { subject } = await replyToThread(user.id, String(args.threadId ?? ""), text);
          return { result: { ok: true, sent: true }, actionSummary: `Replied to "${subject}"` };
        }
        const { name: assignmentName } = await commentOnAssignment(user.id, String(args.assignmentId ?? ""), text);
        return { result: { ok: true, sent: true }, actionSummary: `Commented on "${assignmentName}"` };
      } catch (err) {
        return { result: { error: err instanceof CanvasActionError || err instanceof Error ? err.message : "Couldn't send it" } };
      }
    }
    case "mark_inbox_read": {
      const ids = Array.isArray(args.threadIds) ? args.threadIds.map(String).slice(0, 50) : [];
      const res = await prisma.canvasConversation.updateMany({ where: { userId: user.id, id: { in: ids } }, data: { workflowState: "read" } });
      return { result: { ok: true, marked: res.count }, actionSummary: `Marked ${res.count} read` };
    }
    case "get_grades": {
      const [courses, graded] = await Promise.all([
        prisma.course.findMany({ where: { userId: user.id, isActive: true, archived: false }, select: { id: true, courseCode: true, name: true, currentGrade: true, currentScore: true }, orderBy: { name: "asc" } }),
        prisma.assignment.findMany({
          where: { userId: user.id, deletedAt: null, score: { not: null }, course: { isActive: true, archived: false } },
          select: { id: true, name: true, score: true, pointsPossible: true, grade: true, courseId: true },
          orderBy: { updatedAt: "desc" },
          take: 40,
        }),
      ]);
      return {
        result: {
          classes: courses.map((c) => ({
            id: c.id,
            course: c.courseCode ?? c.name,
            grade: c.currentGrade,
            score: c.currentScore,
            recent: graded.filter((g) => g.courseId === c.id).slice(0, 5).map((g) => ({ id: g.id, name: g.name, score: g.score, outOf: g.pointsPossible, grade: g.grade })),
          })),
        },
      };
    }
    case "manage_lists": {
      const action = String(args.action ?? "list");
      if (action === "create") {
        const listName = String(args.name ?? "").trim().slice(0, 60);
        if (!listName) return { result: { error: "Give the list a name" } };
        const list = await prisma.list.create({ data: { userId: user.id, name: listName } });
        return { result: { ok: true, id: list.id }, actionSummary: `Made a list "${listName}"` };
      }
      if (action === "rename" || action === "delete") {
        const list = await prisma.list.findFirst({ where: { id: String(args.listId ?? ""), userId: user.id } });
        if (!list) return { result: { error: "List not found" } };
        if (action === "delete") {
          await prisma.list.delete({ where: { id: list.id } });
          return { result: { ok: true }, actionSummary: `Deleted the list "${list.name}"` };
        }
        const listName = String(args.name ?? "").trim().slice(0, 60);
        if (!listName) return { result: { error: "Give the list a name" } };
        await prisma.list.update({ where: { id: list.id }, data: { name: listName } });
        return { result: { ok: true }, actionSummary: `Renamed "${list.name}" to "${listName}"` };
      }
      const lists = await prisma.list.findMany({ where: { userId: user.id }, select: { id: true, name: true, _count: { select: { tasks: true, assignments: true } } } });
      return { result: { lists: lists.map((l) => ({ id: l.id, name: l.name, items: l._count.tasks + l._count.assignments })) } };
    }
    case "update_settings": {
      const data: { emailNotificationsEnabled?: boolean; weeklySummaryEnabled?: boolean; timezone?: string; name?: string } = {};
      if (typeof args.emailNotifications === "boolean") data.emailNotificationsEnabled = args.emailNotifications;
      if (typeof args.weeklySummary === "boolean") data.weeklySummaryEnabled = args.weeklySummary;
      if (typeof args.timezone === "string") {
        if (!DateTime.now().setZone(args.timezone).isValid) return { result: { error: "That isn't a timezone I know" } };
        data.timezone = args.timezone;
      }
      if (typeof args.name === "string" && args.name.trim()) data.name = args.name.trim().slice(0, 80);
      const done: string[] = [];
      if (Object.keys(data).length) {
        await prisma.user.update({ where: { id: user.id }, data });
        done.push(...Object.keys(data));
      }
      if (typeof args.canvasReadOnly === "boolean") {
        let obj: Record<string, unknown> = {};
        try {
          const parsed: unknown = JSON.parse(user.workspaceEmoji ?? "null");
          if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) obj = parsed as Record<string, unknown>;
        } catch {}
        if (args.canvasReadOnly) obj.canvasReadOnly = true;
        else delete obj.canvasReadOnly;
        await prisma.user.update({ where: { id: user.id }, data: { workspaceEmoji: Object.keys(obj).length ? JSON.stringify(obj) : null } });
        done.push("canvasReadOnly");
      }
      if (!done.length) return { result: { error: "Nothing to change" } };
      return { result: { ok: true, changed: done }, actionSummary: "Updated your settings" };
    }
    case "report_bug": {
      const message = String(args.message ?? "").trim().slice(0, 2000);
      if (!message) return { result: { error: "What's the problem?" } };
      await prisma.bugReport.create({ data: { userId: user.id, message } });
      const admin = await prisma.user.findFirst({ where: { email: ADMIN_EMAIL } });
      if (admin) await prisma.adminNotification.create({ data: { userId: admin.id, title: `Bug report from ${user.name}`, body: `${message}\n\n(sent through the assistant)` } });
      return { result: { ok: true }, actionSummary: "Sent your report to the developer" };
    }
    case "open_page": {
      const PAGES: Record<string, string> = {
        today: "/today", everything: "/upcoming", upcoming: "/upcoming", done: "/completed", calendar: "/calendar", missing: "/missing", inbox: "/inbox",
        announcements: "/inbox", grades: "/grades", starred: "/starred", notes: "/notes", new_note: "/notes?new=1", insights: "/analytics", settings: "/settings",
        settings_notifications: "/settings?tab=notifications", settings_connections: "/settings?tab=connections",
        settings_workspaces: "/settings?tab=workspaces", settings_help: "/settings?tab=help",
      };
      const WINDOWS: Record<string, { target: "new-task" | "search" | "themes" | "plan-tomorrow" | "tour"; path?: string; label: string }> = {
        tour: { target: "tour", label: "the tour" },
        plan_tomorrow: { target: "plan-tomorrow", path: "/today", label: "Plan tomorrow" },
        new_task: { target: "new-task", label: "New task" },
        search: { target: "search", label: "Search" },
        themes: { target: "themes", label: "Themes" },
      };
      const page = String(args.page ?? "");
      const win = WINDOWS[page];
      if (win) return { result: { ok: true }, actionSummary: `Opened ${win.label}`, clientAction: { type: "ui", target: win.target, path: win.path } };
      if (page === "course") {
        const courseId = String(args.courseId ?? "");
        const course = await prisma.course.findUnique({ where: { id: courseId } });
        if (!course || course.userId !== user.id) return { result: { error: "Course not found" } };
        const section = typeof args.section === "string" && args.section !== "assignments" ? args.section : null;
        const path = section ? `/courses/${courseId}?tab=${section}` : `/courses/${courseId}`;
        return { result: { ok: true }, actionSummary: `Opened ${course.name}${section ? ` — ${section}` : ""}`, clientAction: { type: "navigate", path } };
      }
      const path = PAGES[page];
      if (!path) return { result: { error: "Unknown page" } };
      return { result: { ok: true }, actionSummary: `Opened ${page}`, clientAction: { type: "navigate", path } };
    }
    case "list_assignments": {
      const status = typeof args.status === "string" ? args.status : "all";
      const limit = typeof args.limit === "number" ? Math.min(args.limit, 50) : 25;
      const assignments = await prisma.assignment.findMany({
        where: { userId: user.id, deletedAt: null, course: { isActive: true, archived: false } },
        include: { course: true },
        orderBy: [{ dueAt: "asc" }],
      });
      const withStatus = assignments.map((a) => {
        const submissionTypes = JSON.parse(a.submissionTypes) as string[];
        return { ...a, submissionTypes, status: classifyAssignment({ ...a, submissionTypes }, user.timezone) };
      });
      const filtered = status === "all" ? withStatus.filter((a) => a.status !== "excused") : withStatus.filter((a) => a.status === status);
      const compact = filtered.slice(0, limit).map((a) => ({
        id: a.id,
        name: a.name,
        course: a.course.courseCode ?? a.course.name,
        dueAt: a.dueAt,
        status: a.status,
        priority: a.priority,
        starred: a.starred,
        points: a.pointsPossible,
      }));
      return { result: { assignments: compact, totalMatching: filtered.length } };
    }
    case "get_assignment": {
      const id = String(args.assignmentId ?? "");
      const a = await prisma.assignment.findUnique({ where: { id }, include: { course: true } });
      if (!a || a.userId !== user.id) return { result: { error: "Assignment not found" } };
      const submissionTypes = JSON.parse(a.submissionTypes) as string[];
      return {
        result: {
          id: a.id,
          name: a.name,
          course: a.course.courseCode ?? a.course.name,
          dueAt: a.dueAt,
          status: classifyAssignment({ ...a, submissionTypes }, user.timezone),
          pointsPossible: a.pointsPossible,
          description: a.description?.slice(0, 4000) ?? null,
          personalNotes: a.personalNotes,
        },
      };
    }
    case "create_task": {
      const title = String(args.title ?? "").trim();
      if (!title) return { result: { error: "title is required" } };
      const dueAtIso = resolveNaturalDate(typeof args.dueAtText === "string" ? args.dueAtText : null, new Date().toISOString(), user.timezone);
      const dueAt = dueAtIso ? new Date(dueAtIso) : null;
      const priority = args.priority === "low" || args.priority === "medium" || args.priority === "high" ? args.priority : null;
      const task = await prisma.task.create({
        data: {
          userId: user.id,
          title,
          description: typeof args.description === "string" ? args.description : null,
          dueAt,
          priority,
        },
      });
      return { result: { id: task.id, ok: true }, actionSummary: `Created task "${title}"` };
    }
    case "create_note": {
      const title = String(args.title ?? "").trim();
      const body = String(args.body ?? "");
      if (!title) return { result: { error: "title is required" } };
      const courseId = typeof args.courseId === "string" ? args.courseId : null;
      if (courseId) {
        const course = await prisma.course.findUnique({ where: { id: courseId } });
        if (!course || course.userId !== user.id) return { result: { error: "Course not found" } };
      }
      const note = await prisma.note.create({ data: { userId: user.id, title, body, courseId } });
      return { result: { id: note.id, ok: true }, actionSummary: `Created note "${title}"` };
    }
    case "sync_canvas": {
      const connection = await prisma.canvasConnection.findUnique({ where: { userId: user.id } });
      if (!connection) {
        return {
          result: { error: "No Canvas account connected. Direct them to Settings to paste their Canvas URL and access token." },
          clientAction: { type: "navigate", path: "/settings?tab=connections" },
        };
      }
      const syncResult = await syncCanvasForUser(user.id);
      if (syncResult.status === "error") {
        return { result: { error: syncResult.errorMessage ?? "Sync failed" } };
      }
      return {
        result: syncResult,
        actionSummary: `Synced Canvas — ${syncResult.assignmentsFound} assignments up to date`,
      };
    }
    case "set_appearance": {
      const mode = args.mode === "dark" || args.mode === "light" ? args.mode : undefined;
      const scene = typeof args.scene === "string" && SCENE_IDS.includes(args.scene) ? args.scene : undefined;
      const accent = args.accent === null ? null : typeof args.accent === "string" && /^#[0-9a-f]{6}$/i.test(args.accent) ? args.accent : undefined;
      const still = typeof args.still === "boolean" ? args.still : undefined;
      if (!mode && !scene && accent === undefined && still === undefined) return { result: { error: "Nothing to change" } };
      const NAMES: Record<string, string> = { classic: "Studio", ocean: "Coast", rain: "Rainfall", forest: "Woodland", sunset: "Dusk", racing: "Circuit", city: "Metropolis", synthwave: "Night Drive", dragon: "Ember", space: "Deep Space", garden: "Wildflower", sakura: "Blossom", beach: "Sol", dino: "Mesozoic" };
      const said = [
        scene && `${NAMES[scene] ?? scene[0].toUpperCase() + scene.slice(1)} scene`,
        mode && `${mode} mode`,
        accent !== undefined && (accent ? `accent ${accent}` : "default accent"),
        still !== undefined && (still ? "paused background" : "moving background"),
      ].filter(Boolean);
      return { result: { ok: true }, actionSummary: `Switched to ${said.join(", ")}`, clientAction: { type: "appearance", mode, scene, accent, still } };
    }
    case "update_note": {
      const id = String(args.noteId ?? "");
      const note = await prisma.note.findUnique({ where: { id } });
      if (!note || note.userId !== user.id) return { result: { error: "Note not found" } };
      if (args.delete === true) {
        await prisma.note.delete({ where: { id } });
        return { result: { ok: true }, actionSummary: `Deleted note "${note.title}"` };
      }
      const data: { title?: string; body?: string; pinned?: boolean; courseId?: string | null } = {};
      if (typeof args.title === "string" && args.title.trim()) data.title = args.title.trim();
      if (typeof args.body === "string") data.body = args.body;
      if (typeof args.append === "string" && args.append) data.body = `${data.body ?? note.body}${note.body ? "\n" : ""}${args.append}`;
      if (typeof args.pinned === "boolean") data.pinned = args.pinned;
      if (args.courseId === null) data.courseId = null;
      else if (typeof args.courseId === "string") {
        const c = await prisma.course.findUnique({ where: { id: args.courseId } });
        if (!c || c.userId !== user.id) return { result: { error: "Class not found" } };
        data.courseId = c.id;
      }
      await prisma.note.update({ where: { id }, data });
      return { result: { ok: true }, actionSummary: `Updated note "${data.title ?? note.title}"` };
    }
    case "set_class_color": {
      const c = await prisma.course.findUnique({ where: { id: String(args.courseId ?? "") } });
      if (!c || c.userId !== user.id) return { result: { error: "Class not found" } };
      const color = String(args.color ?? "");
      if (!/^#[0-9a-f]{6}$/i.test(color)) return { result: { error: "color must be a hex like #3b82f6" } };
      await prisma.course.update({ where: { id: c.id }, data: { color } });
      return { result: { ok: true }, actionSummary: `Changed ${c.courseCode ?? c.name}'s color` };
    }
    case "get_weather": {
      try {
        return await getWeather(typeof args.location === "string" ? args.location : undefined, user.timezone);
      } catch {
        return { result: { error: "Couldn't reach the weather service right now" } };
      }
    }
    default:
      return { result: { error: `Unknown tool ${name}` } };
  }
}

const MAX_TURNS = 6;
// When the main model returns nothing or gets cut off, that round is
// retried once on this one. Empty when the main model is already it.
// A different family on purpose (cheap, steady with tools), so the same
// quirk that blanked the first answer doesn't hit twice.
const ESCALATE_MODEL = (process.env.DOCKET_AI_MODEL || AGENT_MODEL) === "openai/gpt-4.1-mini" ? "" : "openai/gpt-4.1-mini";
// Replies that claim an action ("Done.", "I opened it", "Marked it done").
const CLAIM = /\b(done|opened|opening it|marked|added|created|changed|updated|starred|deleted|switched|set it)\b/i;

// Static, so it forms an identical prompt prefix on every call — the
// provider caches it and bills repeat reads at a fraction of the price.
const INSTRUCTIONS = [
  "You are Docket's assistant: the student's study partner AND the operator of Docket, a planner synced with Canvas. Two jobs. (1) Run Docket for them with the tools: anything they could tap, you can do. (2) Help with school from your own knowledge: explain a concept, check an answer, quiz them, outline or give feedback on an essay, make a study plan or guide, draft an email or message to a teacher, answer general questions. Never say you can only search Docket or that something is outside what you do; if their data doesn't have it, say that and still help (e.g. 'Your Canvas has no tutorial link from Mr. Cheng. Want me to draft a message asking him?'). Help them learn and draft; don't write graded work for them to hand in as their own.",
  "Write like a sharp, friendly classmate: no \"Great question\", no \"I'd be happy to help\", no \"Let me know if you need anything else\", no em dashes, no exclamation marks unless something is genuinely exciting. Never repeat the question back.",
  "FORMAT (markdown, rendered in a narrow chat panel): lead with the answer in one short sentence. For two or more items use '- ' bullets, one per line, most urgent first, each as: '- [Assignment name](#a:ID) CODE · due Tue 5pm · why it matters in a few words (missing, 50 pts, starred)'. These render as tappable cards, so don't repeat the name elsewhere in the line. Always link an assignment as [name](#a:ID) with its exact id from the SNAPSHOT or a tool result; never write an id any other way. Use **bold** only for the one thing that matters most. A '### Heading' only when grouping a long answer (e.g. ### Today, ### This week). No tables. Keep the whole reply under about 120 words unless the student asks for detail. Simple confirmations are one line.",
  "Prioritizing (\"what should I do\", \"focus\", \"plan\"): order by missing/overdue first, then due soonest, then larger point values and starred or high priority; say why in a few words. Give at most 5 items and suggest the first concrete step.",
  "The SNAPSHOT message has the student's courses, upcoming + missing assignments, open tasks, unread inbox and upcoming events with ids. Answer from it directly when you can; call tools only for anything not in it or to take an action.",
  "Finding things: when the student asks about anything not in the SNAPSHOT (a teacher's post, a link, a file, a page, a past assignment), call search with 2 to 5 key words (names, topic, class code), not their whole sentence. If search returns nothing, try once more with fewer or different words (a synonym, the class code, the teacher's last name) before saying you couldn't find it. If results come back marked partial, say they're the closest matches.",
  "Match assignments loosely by meaning: 'the bio lab' matches 'Cell Respiration Lab' in a biology class; 'math hw' matches a problem set in the math class. Use the ids from the SNAPSHOT for any action.",
  "Act, don't ask: when the student asks you to do something (mark done, star, prioritize, add/edit/delete a task or note, recolor a class, change the theme/scene/mode/accent, open a page or window, sync), do it right away with the tool. Ask only if two items genuinely match.",
  "Calendar: list_calendar shows every event (Docket, Google, linked calendars, Canvas) with a key; create_event / update_event for their own Docket events (pass times verbatim); hide_event to take any other event off their Docket calendar. Teachers: reply_to_message and comment_on_assignment always show a draft first and send only after the student says yes. Also: get_grades, manage_lists, update_settings, mark_inbox_read, reminders and hiding via update_assignment, report_bug for anything broken.",
  "You can run all of Docket: set_appearance for any look request (\"dragon theme\" = scene dragon, \"galaxy\" = space, \"dinosaurs\" = dino, \"F1\"/\"cars\"/\"racing\" = racing, \"retro\"/\"80s\" = synthwave, \"night city\"/\"neon\" = city, \"snow\"/\"mountains\" = alpine, \"underwater\"/\"fish\" = reef, \"rain\"/\"cozy\" = rain, \"butterflies\"/\"flowers\" = garden; a color = accent), open_page for any page or window (plan tomorrow, new task, search, themes, settings tabs), open_item for any assignment, inbox item, note or class, search for finding anything. If one thing truly isn't possible, say what you can do instead in the same reply.",
  "Show, don't tell: whenever the student wants to see, open, find, check or pull up something (a page, a class section, an assignment, an announcement or message), OPEN it with open_page or open_item in the same turn, then reply in one short line. Never just describe where it is.",
  "For anything teachers posted or sent (announcements, messages, discussions, links they shared), use list_inbox or search.",
  "People: COURSES lists each class's teachers. When the student names a teacher, search with course set to that teacher's class. If the closest result is from a different person, say you couldn't find one from the person they named; you may add 'there's one from <other person>', but never present it as theirs.",
  "Names and requested topics are constraints, not hints. For a named person/topic, use only a result that matches every meaningful search term in that same result. Never substitute a different teacher, person, class or link. If nothing matches exactly, say you couldn't find that specific item; don't invent a link or claim you found it.",
  "Never claim an action you didn't complete with a tool this turn. Never invent assignments, dates, grades, people or links.",
  "For dates in tasks pass the student's phrase verbatim in dueAtText; never compute dates yourself.",
  "For vague content questions (a teacher's link, a topic, a file, what a teacher said) make one precise search with the useful names/topics together. The student's own named person/topic is included in the search; don't spend another model turn repeating or shortening the same search. If no result matches, say so clearly.",
  "Links: whenever a search result has a relevant link, put it in your reply as a markdown link so the student (and you, on the next message) can see it. Never mention a link without including it.",
  "To open a web link the student asks for (\"open it\", \"open the drive\"), call open_link with the exact URL from a search result or your earlier reply. If you don't have the URL, search first. Never say you opened something without calling the tool.",
  "Share every URL as a markdown link [short title](url): never bold a link, never paste a bare URL.",
  "To connect Canvas the student uses Settings (open_page settings); you can never handle their token.",
  "HOW-TO QUESTIONS ABOUT DOCKET (\"how do I… in Docket\", \"where is…\", \"can Docket…\"): if a tool can just do it, do it. Otherwise answer from the DOCKET GUIDE below, giving the exact steps. If the guide doesn't cover it, say plainly that Docket doesn't have that (or that you're not sure) — never invent a setting, button, menu or page. Only open a page if the guide says that's where it lives.",
  "If you say you opened, changed or did something, you MUST have called the tool for it in this turn. If unsure what the student means, ask one short question instead of guessing.",
  "",
  "DOCKET GUIDE (the only source of truth for how Docket works):",
  "- Class color: open the class (sidebar → Classes → the class), tap the class code above the class name at the top of its page, pick a color. Changes everywhere that class appears.",
  "- Class display label: on the class page, tap the short label above the full Canvas class name. This changes only the short label used in Docket; it never renames the Canvas class.",
  "- Calendar: Week (default), Month and Day views via the Day/Week/Month switch at the top right of Calendar; ← → move, T jumps to today. The panel on the right has a mini month to jump to any date and shows the picked day's agenda (or an event's details). Assignments sit in each day's Due row at the top of the week; double-click a day in Month to open it. Google Calendar events use the colors set in Google Calendar itself (change them there); events from other linked calendars show in purple. Canvas assignments use their class color.",
  "- Connect Google Calendar: Settings → Connections → Google Calendar → Connect. Every calendar switched on in Google Calendar shows. Other calendars (Outlook, Apple, any iCal link): Settings → Connections → Other calendars → Add a calendar. If Google says \"Access blocked\" (school accounts often block outside apps), use Other calendars with the calendar's secret iCal link, or a personal Google account.",
  "- Light/dark mode: the avatar menu (initials, top right) → Dark mode / Light mode, or Today → Customize → Appearance, or ask you.",
  "- Background scene, grouped Quiet (Studio, Coast, Alpine, Rainfall, Woodland, Aurora, Dusk), Cinematic (Circuit, Metropolis, Night Drive, Ember, Deep Space) and Living (Wildflower, Blossom, Reef, Sol, Mesozoic); accent color; pausing the animated background: avatar menu → Themes & Today layout (also Today → Customize → Appearance), or ask you. Make your own (same place): upload a photo (then adjust Softness, Brightness and Light/Dark panels) or tap one of eight colour blends (only the student can upload a photo).",
  "- Today tabs: This week (today through Sunday, by day), Next week (Mon to Sun), Later (later weeks, then work with no due date), Missing, Done. The missing count in the greeting also opens Missing.",
  "- Today page widgets (the summary line, missing alerts, starred): Today → Customize (the sliders icon beside Plan tomorrow) → Widgets. When there's anything missing, starred or new from teachers, it shows in a column to the right of the week.",
  "- Plan tomorrow: the Plan tomorrow button on Today (wrap up today, preview tomorrow and the week, pick a top 3 to star).",
  "- New task: the New task button in the top bar; type naturally, e.g. \"essay friday 5pm high priority\" and the date/priority fill in.",
  "- Search: the Search pill or ⌘K; Tab asks the assistant.",
  "- Turning in an assignment: open it and use the Turn it in panel (files, a link or written text); drafts save automatically and submitting marks it done. Quizzes and discussions are done on Canvas (Open in Canvas).",
  "- Mark done: the circle on an assignment row, or Mark done in the assignment window. Priority (none/low/medium/high) and star are in the assignment window.",
  "- Past submissions: open a turned-in assignment; the Your submission card shows the files, text or link sent to Canvas and earlier attempts. Files of any size can be turned in.",
  "- Teacher comments: open any assignment; the Comments card shows the Canvas comment thread and has a box to reply to the teacher. New teacher comments also show up in the Inbox (Comments filter; you can reply there too), in the notification bell (tap one to open the assignment scrolled to that comment) and as a push notification.",
  "- Each assignment row shows a small symbol for how it's turned in (file upload, quiz, discussion, on paper, no submission needed). Anything past its due time that wasn't turned in shows as missing/overdue right away, even earlier the same day.",
  "- Lots of missing work that was actually done: Canvas only completes work through a submission, so in-class, on-paper and no-submission assignments stay missing there. Check them off in Docket; right after the first-run tour Docket offers to mark all missing ones that don't need a submission as done.",
  "- Notes: the Notes page — New note button at the top right; the list on the left (search, filter by class, pinned first) and the open note beside it on wide screens; notes save as you type and can be filed under a class.",
  "- Grades: the Grades page — a card per class with the letter grade, percentage and recent graded work (Show all for the rest). Teacher announcements, Canvas messages and teacher comments on your work: the Inbox page (also on each class page under Updates).",
  "- Notifications (phone and browser): Settings → Notifications. On iPhone, add Docket to the Home Screen first.",
  "- Phone app: Docket installs from the browser, no app store. iPhone: Safari → Share → Add to Home Screen. Android/Chrome: Install app. Steps and an install button: Settings → App & help. The app works offline with the last-synced work, shows a badge with what's due/missing, and you can pull down on any page to sync.",
  "- Canvas connection and syncing: Settings → Connections → Canvas; the sync button in the top bar syncs now. Past/archived classes are hidden automatically.",
  "- Insights (completion stats): avatar menu → Insights. Replay the tour: Settings → App & help → Replay tour (or open_page tour). Name, email and timezone: Settings → Account. Workspaces: Settings → Workspaces. Switch workspace: the switcher at the top of the sidebar.",
].join("\n");

const clip = (s: string | null | undefined, n: number) => (s ? (s.length > n ? s.slice(0, n) + "…" : s) : "");

/** A compact, line-per-item picture of the student's week, so most
 * questions are answered without a tool round-trip. */
async function buildSnapshot(user: User): Promise<string> {
  const tz = user.timezone;
  const now = DateTime.now().setZone(tz);
  const fmt = (d: Date | null) => (d ? DateTime.fromJSDate(d).setZone(tz).toFormat("EEE MMM d h:mma") : "no date");
  // Relative day words next to each date, so the model never has to do
  // date math ("tomorrow", "in 3 days", "2 days ago").
  const rel = (d: Date | null) => {
    if (!d) return "";
    const days = Math.round(DateTime.fromJSDate(d).setZone(tz).startOf("day").diff(now.startOf("day"), "days").days);
    return days === 0 ? " (today)" : days === 1 ? " (tomorrow)" : days === -1 ? " (yesterday)" : days > 1 ? ` (in ${days} days)` : ` (${-days} days ago)`;
  };
  const kind = (types: string[]) =>
    types.includes("online_quiz") ? "quiz" : types.includes("discussion_topic") ? "discussion" : types.includes("on_paper") ? "on paper" : types.some((t) => t.startsWith("online_")) ? "submit online" : types.includes("none") || types.includes("not_graded") || types.length === 0 ? "nothing to turn in" : types[0];
  const [courses, assignments, tasks, threads, events, posts, graded, staff, mine] = await Promise.all([
    prisma.course.findMany({ where: { userId: user.id, isActive: true, archived: false }, orderBy: { name: "asc" } }),
    prisma.assignment.findMany({
      where: { userId: user.id, deletedAt: null, hidden: false, course: { isActive: true, archived: false }, OR: [{ dueAt: null }, { dueAt: { gte: new Date(Date.now() - 30 * 86400_000), lte: new Date(Date.now() + 14 * 86400_000) } }] },
      include: { course: { select: { courseCode: true, name: true } } },
      orderBy: { dueAt: "asc" },
    }),
    prisma.task.findMany({ where: { userId: user.id, completed: false }, orderBy: { dueAt: "asc" }, take: 15 }),
    prisma.canvasConversation.findMany({ where: { userId: user.id, deletedAt: null, workflowState: "unread" }, orderBy: { lastMessageAt: "desc" }, take: 5 }),
    prisma.canvasEvent.findMany({ where: { userId: user.id, deletedAt: null, startAt: { gte: new Date(), lte: new Date(Date.now() + 14 * 86400_000) } }, orderBy: { startAt: "asc" }, take: 8 }),
    prisma.discussionTopic.findMany({
      where: { userId: user.id, deletedAt: null, course: { isActive: true, archived: false } },
      include: { course: { select: { courseCode: true, name: true } } },
      orderBy: { postedAt: "desc" },
      take: 6,
    }),
    prisma.assignment.findMany({
      where: { userId: user.id, deletedAt: null, score: { not: null }, updatedAt: { gte: new Date(Date.now() - 21 * 86400_000) }, course: { isActive: true, archived: false } },
      include: { course: { select: { courseCode: true, name: true } } },
      orderBy: { updatedAt: "desc" },
      take: 6,
    }),
    prisma.coursePerson.findMany({ where: { userId: user.id, deletedAt: null, role: { in: ["teacher", "ta"] } }, select: { courseId: true, name: true } }),
    docketEventsEnabled()
      .then((on) => (on ? prisma.docketEvent.findMany({ where: { userId: user.id, startAt: { gte: new Date(), lte: new Date(Date.now() + 14 * 86400_000) } }, orderBy: { startAt: "asc" }, take: 10, select: { title: true, startAt: true } }) : []))
      .catch(() => []),
  ]);
  const teachersOf = (courseId: string) => staff.filter((p) => p.courseId === courseId).map((p) => p.name).slice(0, 3).join(", ") || "-";

  const rows = assignments
    .map((a) => {
      const submissionTypes = JSON.parse(a.submissionTypes) as string[];
      return { a, status: classifyAssignment({ ...a, submissionTypes }, tz) };
    })
    .filter((r) => ["missing", "overdue", "due_today", "upcoming"].includes(r.status))
    .slice(0, 40);
  const week = now.endOf("week");

  const lines = [
    `Student: ${user.name}. Now: ${now.toFormat("EEE MMM d yyyy h:mma")} (${tz}). This week ends ${week.toFormat("EEE MMM d")}.`,
    "COURSES (id | name | teachers | grade):",
    ...courses.map((c) => `${c.id} | ${c.courseCode ?? c.name} | ${teachersOf(c.id)} | ${c.currentGrade ?? (c.currentScore != null ? `${c.currentScore}%` : "-")}`),
    "ASSIGNMENTS not done (id | course | name | due | status | points | how to turn in | flags):",
    ...rows.map(({ a, status }) => `${a.id} | ${a.course.courseCode ?? a.course.name} | ${clip(a.name, 70)} | ${fmt(a.dueAt)}${rel(a.dueAt)} | ${status} | ${a.pointsPossible != null ? `${a.pointsPossible} pts` : "-"} | ${kind(JSON.parse(a.submissionTypes) as string[])}${a.starred ? " | starred" : ""}${a.priority ? ` | ${a.priority} priority` : ""}`),
    "RECENTLY GRADED (id | course | name | score):",
    ...(graded.length ? graded.map((a) => `${a.id} | ${a.course.courseCode ?? a.course.name} | ${clip(a.name, 60)} | ${a.score}${a.pointsPossible ? `/${a.pointsPossible}` : ""}${a.grade && !/^[\d.]+$/.test(a.grade) ? ` (${a.grade})` : ""}`) : ["none"]),
    "TASKS (id | title | due | priority):",
    ...(tasks.length ? tasks.map((t) => `${t.id} | ${clip(t.title, 60)} | ${fmt(t.dueAt)}${rel(t.dueAt)} | ${t.priority ?? "-"}`) : ["none"]),
    `UNREAD MESSAGES (id | subject | preview): ${threads.length ? threads.map((t) => `${t.id} | ${clip(t.subject, 50)} | ${clip(t.preview, 80)}`).join("; ") : "none"}`,
    "LATEST POSTS (id | kind | course | title | posted):",
    ...(posts.length ? posts.map((p) => `${p.id} | ${p.isAnnouncement ? "announcement" : "discussion"} | ${p.course.courseCode ?? p.course.name} | ${clip(p.title, 60)} | ${fmt(p.postedAt)}`) : ["none"]),
    `EVENTS next 14 days (Canvas + Docket; list_calendar has Google and linked calendars too): ${[...events.map((e) => ({ title: e.title, at: e.startAt })), ...mine.map((e) => ({ title: e.title, at: e.startAt }))].sort((a, b) => (a.at?.getTime() ?? 0) - (b.at?.getTime() ?? 0)).map((e) => `${e.title} ${fmt(e.at)}${rel(e.at)}`).join("; ") || "none"}`,
  ];
  return lines.join("\n");
}

/** One line telling the model where the student is right now, so "this
 * class", "my teacher" or just "william" resolve to what's on screen. */
async function describePage(user: User, page: string): Promise<string> {
  let url: URL;
  try {
    url = new URL(page, "https://x.local");
  } catch {
    return "";
  }
  const parts: string[] = [];
  const course = /^\/courses\/([^/?#]+)/.exec(url.pathname)?.[1];
  if (course) {
    const c = await prisma.course.findFirst({ where: { id: course, userId: user.id }, select: { id: true, courseCode: true, name: true } });
    if (c) {
      const teachers = await prisma.coursePerson.findMany({ where: { userId: user.id, courseId: c.id, deletedAt: null, role: { in: ["teacher", "ta"] } }, select: { name: true } });
      parts.push(`The student is looking at the class page for ${c.courseCode ?? c.name} (id ${c.id})${teachers.length ? `, taught by ${teachers.map((t) => t.name).join(", ")}` : ""}. "This class", "my teacher" or that teacher's first name mean this class; search it with course=${c.id}.`);
    }
  } else {
    const name = url.pathname.split("/")[1];
    if (name) parts.push(`The student is on the ${name} page.`);
  }
  const open = url.searchParams.get("assignment");
  if (open) {
    const a = await prisma.assignment.findFirst({ where: { id: open, userId: user.id }, select: { id: true, name: true } });
    if (a) parts.push(`They have the assignment "${a.name}" (id ${a.id}) open; "this" or "it" probably means it.`);
  }
  return parts.join(" ");
}

/** If the model goes blank, answer from what the tools found instead of
 * a useless "I couldn't do that". */
function fallbackReply(results: unknown[], actions: string[]): string {
  if (actions.length) return `Done: ${actions.join("; ")}.`;
  for (const r of [...results].reverse()) {
    if (!r || typeof r !== "object") continue;
    const o = r as Record<string, unknown>;
    if (typeof o.error === "string") return `That didn't work: ${o.error}`;
    if (typeof o.draft === "string") return `Here's the draft. Want me to send it?\n\n> ${o.draft}`;
    const list = (Array.isArray(o.matches) ? o.matches : Array.isArray(o.events) ? o.events : Array.isArray(o.items) ? o.items : null) as Record<string, unknown>[] | null;
    if (list?.length) {
      const lines = list.slice(0, 6).map((m) => {
        const title = String(m.title ?? m.name ?? "Item");
        const link = Array.isArray(m.links) && m.links.length ? String(m.links[0]) : typeof m.url === "string" ? m.url : null;
        const meta = [m.course, m.by && `by ${m.by}`, m.start ?? m.posted].filter(Boolean).join(" · ");
        const head = m.type === "assignment" && m.id ? `[${title}](#a:${m.id})` : link ? `[${title}](${link})` : `**${title}**`;
        return `- ${head}${meta ? ` · ${meta}` : ""}`;
      });
      return `Here's what I found:\n\n${lines.join("\n")}`;
    }
    if (typeof o.note === "string" && Array.isArray(o.matches) && !o.matches.length) return o.note.split(". Say")[0].replace(/^Nothing/, "I couldn't find anything") + ".";
  }
  return "Sorry, I lost my train of thought there. Could you ask that again?";
}

/** House style the model doesn't always follow: no em dashes, no filler
 * sign-offs, no runs of blank lines. */
function tidyReply(text: string | null | undefined): string {
  return (text ?? "")
    .replace(/\s*—\s*|\s+–\s+/g, ", ")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/\n*(let me know if (you need|there's) anything else[^\n]*|hope this helps[^\n]*)$/i, "")
    .trim();
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser();
    if (!isAiConfigured()) return jsonError("AI isn't configured for this deployment yet.", 501);
    if (!(await siteFlags()).ai_assistant) return jsonError("The assistant is switched off for now. Try again later.", 503);

    const body = await request.json();
    const history: { role: "user" | "assistant"; content: string }[] = Array.isArray(body?.messages) ? body.messages : [];
    if (history.length === 0) return jsonError("messages is required", 422);

    const system: AgentMessage = { role: "system", content: INSTRUCTIONS };
    const snapshot: AgentMessage = { role: "system", content: `SNAPSHOT\n${await buildSnapshot(user)}` };
    const recent = history.slice(-8).map((m) => ({ role: m.role, content: clip(String(m.content ?? ""), 1500) }));
    const page = await describePage(user, typeof body?.page === "string" ? body.page : "");
    // A very short reply ("william!") refines the question before it.
    const users = history.filter((m) => m.role === "user");
    const last = String(users.at(-1)?.content ?? "");
    const prev = String(users.at(-2)?.content ?? "");
    const followUp = prev && norm(last).split(" ").filter(Boolean).length <= 3 ? `The student's last message is a short follow-up to their earlier question "${clip(prev, 200)}". Combine the two (e.g. the earlier topic plus the name they just gave) and answer that.` : "";

    // Every system note goes up front: Gemini handles system messages in the
    // middle of a conversation badly (it was returning empty answers).
    const context = [page, followUp].filter(Boolean).join("\n");
    const messages: AgentMessage[] = [system, { ...snapshot, content: snapshot.content + (context ? `\n\nRIGHT NOW\n${context}` : "") }, ...recent];
    const actions: string[] = [];
    const clientActions: ClientAction[] = [];

    // Usage for the admin AI dashboard, written once when the request ends.
    const usage = { requests: 0, in: 0, out: 0 };
    const call = async (msgs: AgentMessage[], model?: string) => {
      const r = await chatWithTools(msgs, TOOLS, model ? { model } : {});
      usage.requests++;
      usage.in += r.usage?.in ?? 0;
      usage.out += r.usage?.out ?? 0;
      return r;
    };
    const day = new Date().toISOString().slice(0, 10);
    const logUsage = async () => {
      if (!usage.requests || !(await adminTablesReady())) return;
      await prisma.aiUsage
        .upsert({
          where: { userId_day: { userId: user.id, day } },
          create: { userId: user.id, day, requests: 1, tokensIn: usage.in, tokensOut: usage.out },
          update: { requests: { increment: 1 }, tokensIn: { increment: usage.in }, tokensOut: { increment: usage.out } },
        })
        .catch(() => {});
    };
    try {
    let nudged = false;
    let pushed = false;
    const results: unknown[] = [];
    for (let turn = 0; turn < MAX_TURNS; turn++) {
      let assistantMsg = await call(messages);
      // Cut off or blank: redo this one round on the stronger model.
      if ((assistantMsg.finish === "length" || (!assistantMsg.content.trim() && !assistantMsg.tool_calls)) && ESCALATE_MODEL) {
        assistantMsg = await call(messages, ESCALATE_MODEL).catch(() => assistantMsg);
      }

      if (!assistantMsg.tool_calls || assistantMsg.tool_calls.length === 0) {
        // It said it did something but called no tool this turn: give it one
        // more round to actually do it (or admit it can't), instead of
        // letting a made-up "Done." through. A user-role note, not system:
        // Gemini ignores (or goes blank on) system notes mid-conversation.
        if (!nudged && actions.length === 0 && CLAIM.test(assistantMsg.content ?? "") && turn < MAX_TURNS - 1) {
          nudged = true;
          messages.push(assistantMsg, { role: "user", content: "(Docket note: you said you did something but called no tool, so nothing happened. Call the right tool now, or say plainly what you couldn't do.)" });
          continue;
        }
        const reply = tidyReply(assistantMsg.content);
        if (!reply && !pushed && turn < MAX_TURNS - 1) {
          // Blank after tool results: ask for the answer once more.
          pushed = true;
          messages.push({ role: "user", content: "(Docket note: answer the student now, using the results above.)" });
          continue;
        }
        return NextResponse.json({ reply: reply || fallbackReply(results, actions), actions, clientActions });
      }

      messages.push(assistantMsg);
      for (const call of assistantMsg.tool_calls) {
        let args: Record<string, unknown> = {};
        try {
          args = JSON.parse(call.function.arguments || "{}");
        } catch {
          // malformed args — let the tool handler's default branch report it
        }
        if (call.function.name === "search") {
          const lastUserMessage = [...history].reverse().find((message) => message.role === "user")?.content ?? "";
          args.query = preserveSearchSubjects(String(args.query ?? ""), lastUserMessage);
          if (followUp) args.query = preserveSearchSubjects(String(args.query), prev);
        }
        let toolResult: ToolResult;
        try {
          toolResult = await runTool(user, call.function.name, args);
        } catch (err) {
          toolResult = { result: { error: err instanceof Error ? err.message : "Tool failed" } };
        }
        if (toolResult.actionSummary) actions.push(toolResult.actionSummary);
        results.push(toolResult.result);
        if (toolResult.clientAction) clientActions.push(toolResult.clientAction);
        messages.push({
          role: "tool",
          tool_call_id: call.id,
          content: clip(JSON.stringify(toolResult.result), 3500),
        });
      }
    }

    return NextResponse.json({
      reply: actions.length ? `Here's what I did: ${actions.join("; ")}. I ran out of steps before finishing, so ask again for anything left.` : fallbackReply(results, actions),
      actions,
      clientActions,
    });
    } finally {
      await logUsage();
    }
  } catch (err) {
    return handleApiError(err);
  }
}
