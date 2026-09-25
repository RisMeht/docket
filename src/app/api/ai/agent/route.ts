import { NextRequest, NextResponse } from "next/server";
import { requireUser, handleApiError, jsonError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";
import { classifyAssignment, needsCanvasSubmission } from "@/lib/status";
import { syncCanvasForUser } from "@/lib/canvas/sync";
import { markModuleItemDoneOnCanvas, unmarkModuleItemDoneOnCanvas } from "@/lib/canvas/module-completion";
import { syncAssignmentPlannerComplete } from "@/lib/canvas/planner-completion";
import { isAiConfigured, chatWithTools, type AgentMessage, type ToolDef } from "@/lib/ai";
import { resolveNaturalDate } from "@/lib/natural-date";
import type { User } from "@prisma/client";

export const maxDuration = 60;

type ClientAction = { type: "set_theme"; theme: "light" | "dark" } | { type: "navigate"; path: string };

const TOOLS: ToolDef[] = [
  {
    type: "function",
    function: {
      name: "list_assignments",
      description:
        "List the student's Canvas assignments, optionally filtered by status. Use this first whenever you need an assignment's id, or to answer 'what's due', 'what's missing', 'what should I focus on', etc. Always call this before mutating an assignment you don't already have the id for.",
      parameters: {
        type: "object",
        properties: {
          status: {
            type: "string",
            enum: ["missing", "overdue", "due_today", "upcoming", "completed", "no_due_date", "all"],
            description: "Filter by status. 'all' returns every non-completed item plus recently completed ones.",
          },
          limit: { type: "number", description: "Max items to return, default 25." },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_assignment",
      description: "Get full details of one assignment, including its description text, to help the student understand or work through it.",
      parameters: {
        type: "object",
        properties: { assignmentId: { type: "string" } },
        required: ["assignmentId"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "toggle_assignment_complete",
      description: "Mark an assignment as done or not done. Mirrors onto the student's Canvas planner too, but never submits anything to Canvas.",
      parameters: {
        type: "object",
        properties: {
          assignmentId: { type: "string" },
          completed: { type: "boolean" },
        },
        required: ["assignmentId", "completed"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "set_assignment_priority",
      description: "Set or clear an assignment's priority.",
      parameters: {
        type: "object",
        properties: {
          assignmentId: { type: "string" },
          priority: { type: ["string", "null"], enum: ["low", "medium", "high", null] },
        },
        required: ["assignmentId", "priority"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "star_assignment",
      description: "Star or unstar an assignment for quick access.",
      parameters: {
        type: "object",
        properties: { assignmentId: { type: "string" }, starred: { type: "boolean" } },
        required: ["assignmentId", "starred"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "create_task",
      description: "Create a new personal task (not from Canvas) — for things like 'buy a new backpack' or 'email professor'.",
      parameters: {
        type: "object",
        properties: {
          title: { type: "string" },
          dueAtText: {
            type: "string",
            description:
              "The due date/time VERBATIM as the student said it (e.g. 'next saturday', 'tomorrow at 5pm', 'in 3 days') — do not compute or resolve a date yourself, just pass the phrase through as-is; it's parsed deterministically server-side. Omit for no due date.",
          },
          priority: { type: ["string", "null"], enum: ["low", "medium", "high", null] },
          description: { type: "string" },
        },
        required: ["title"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "list_tasks",
      description: "List the student's personal (non-Canvas) tasks.",
      parameters: {
        type: "object",
        properties: { includeCompleted: { type: "boolean" } },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "toggle_task_complete",
      description: "Mark a personal task as done or not done.",
      parameters: {
        type: "object",
        properties: { taskId: { type: "string" }, completed: { type: "boolean" } },
        required: ["taskId", "completed"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "create_note",
      description: "Create a free-form note, optionally attached to a course.",
      parameters: {
        type: "object",
        properties: {
          title: { type: "string" },
          body: { type: "string" },
          courseId: { type: "string" },
        },
        required: ["title", "body"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "list_courses",
      description:
        "List every one of the student's Canvas courses, with term and current grade. Use this to answer 'what classes am I taking', to resolve a course name to an id, or before searching within a specific course.",
      parameters: { type: "object", properties: {} },
    },
  },
  {
    type: "function",
    function: {
      name: "find_people",
      description:
        "Search course rosters (teachers, TAs, students) by name across every one of the student's courses. Use this to answer things like 'which class do I have with Professor X' or 'who is the TA for Y' — it returns every course a matching person is enrolled in.",
      parameters: {
        type: "object",
        properties: { query: { type: "string", description: "Full or partial name to search for, e.g. 'Rivera' or 'Prof. Chen'." } },
        required: ["query"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "search_course_content",
      description:
        "Full-text search across everything synced from Canvas — announcements, discussions, pages, files, and modules — for a keyword or phrase. Use this for anything the student references vaguely or by content rather than by exact name: a teacher's posted link ('what's the tutorial link Professor X shared'), a topic ('anything about the midterm'), a file ('where's the syllabus pdf'), office hours, a Zoom/Meet link, etc. Each match includes any URLs found in it — read those back to the student when relevant instead of just saying content exists.",
      parameters: {
        type: "object",
        properties: {
          query: { type: "string", description: "Keyword or phrase to search for." },
          limit: { type: "number", description: "Max matches to return, default 10." },
        },
        required: ["query"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_course_overview",
      description:
        "Full detail on one course: teacher and TA names, current grade, whether a syllabus/modules/pages/files/announcements exist and how many, and the syllabus text itself if present. Call list_courses first to resolve the courseId. Use this whenever the student asks anything about a specific course as a whole — who teaches it, what's in it, its syllabus — rather than a specific assignment.",
      parameters: {
        type: "object",
        properties: { courseId: { type: "string" } },
        required: ["courseId"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "open_course_page",
      description:
        "Navigates the student's screen directly to a specific section of a course they're looking at — e.g. 'pull up the MATH205A syllabus' or 'show me the modules for CS280'. Call list_courses first to resolve the courseId. This actually changes what's on their screen, so only call it when they ask to see/open/pull up/go to something, not when they're just asking a question you can answer from get_course_overview or search_course_content.",
      parameters: {
        type: "object",
        properties: {
          courseId: { type: "string" },
          section: {
            type: "string",
            enum: ["assignments", "syllabus", "modules", "pages", "people", "files"],
            description: "Which tab of the course page to open.",
          },
        },
        required: ["courseId", "section"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "sync_canvas",
      description: "Trigger a real, immediate sync with the student's connected Canvas account, pulling in the latest courses and assignments. Use this whenever the student asks to sync, refresh, or update from Canvas.",
      parameters: { type: "object", properties: {} },
    },
  },
  {
    type: "function",
    function: {
      name: "set_theme",
      description: "Switch the app's color theme. Use when the student asks for dark mode, light mode, or to change the theme.",
      parameters: {
        type: "object",
        properties: { theme: { type: "string", enum: ["light", "dark"] } },
        required: ["theme"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_canvas_connection_status",
      description: "Check whether the student has a Canvas account connected, and if so, when it last synced. Use this before explaining how to connect Canvas, or when asked whether Canvas is connected.",
      parameters: { type: "object", properties: {} },
    },
  },
  {
    type: "function",
    function: {
      name: "open_settings",
      description: "Navigate the student to the Settings page — e.g. when they need to connect Canvas (paste their access token there, which you can never do on their behalf) or change their profile/timezone.",
      parameters: { type: "object", properties: {} },
    },
  },
  {
    type: "function",
    function: {
      name: "get_weather",
      description:
        "Get the real current weather and today's forecast for a place. Use whenever the student asks about weather, temperature, rain, or what to wear/pack. If they don't name a place, omit location and it falls back to their timezone's region.",
      parameters: {
        type: "object",
        properties: { location: { type: "string", description: "City or place name, e.g. 'Boston' or 'Boston, MA'. Omit to use the student's timezone region." } },
      },
    },
  },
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

function textSnippet(html: string | null, query: string, radius = 160): string {
  if (!html) return "";
  const text = html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  const idx = text.toLowerCase().indexOf(query.toLowerCase());
  if (idx === -1) return text.slice(0, radius);
  const start = Math.max(0, idx - radius / 2);
  return (start > 0 ? "…" : "") + text.slice(start, start + radius) + "…";
}

async function runTool(user: User, name: string, args: Record<string, unknown>): Promise<ToolResult> {
  switch (name) {
    case "list_courses": {
      const courses = await prisma.course.findMany({ where: { userId: user.id }, orderBy: [{ isActive: "desc" }, { name: "asc" }] });
      return {
        result: {
          courses: courses.map((c) => ({
            id: c.id,
            name: c.name,
            courseCode: c.courseCode,
            term: c.term,
            isActive: c.isActive,
            currentGrade: c.currentGrade,
            currentScore: c.currentScore,
          })),
        },
      };
    }
    case "find_people": {
      const query = String(args.query ?? "").trim();
      if (!query) return { result: { error: "query is required" } };
      const people = await prisma.coursePerson.findMany({
        where: { userId: user.id, deletedAt: null },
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
    case "search_course_content": {
      const query = String(args.query ?? "").trim();
      if (!query) return { result: { error: "query is required" } };
      const limit = typeof args.limit === "number" ? Math.min(args.limit, 25) : 10;
      const q = query.toLowerCase();

      const [topics, pages, files, modules] = await Promise.all([
        prisma.discussionTopic.findMany({ where: { userId: user.id, deletedAt: null }, include: { course: true } }),
        prisma.coursePage.findMany({ where: { userId: user.id, deletedAt: null }, include: { course: true } }),
        prisma.courseFile.findMany({ where: { userId: user.id, deletedAt: null }, include: { course: true } }),
        prisma.courseModule.findMany({ where: { userId: user.id, deletedAt: null }, include: { course: true } }),
      ]);

      type Match = { type: string; course: string; title: string; snippet: string; links: string[]; url: string | null };
      const matches: Match[] = [];

      for (const t of topics) {
        const haystack = `${t.title} ${t.message ?? ""} ${t.authorName ?? ""}`.toLowerCase();
        if (!haystack.includes(q)) continue;
        matches.push({
          type: t.isAnnouncement ? "announcement" : "discussion",
          course: t.course.courseCode ?? t.course.name,
          title: t.title,
          snippet: textSnippet(t.message, query),
          links: extractLinks(t.message),
          url: t.htmlUrl,
        });
      }
      for (const p of pages) {
        const haystack = `${p.title} ${p.body ?? ""}`.toLowerCase();
        if (!haystack.includes(q)) continue;
        matches.push({
          type: "page",
          course: p.course.courseCode ?? p.course.name,
          title: p.title,
          snippet: textSnippet(p.body, query),
          links: extractLinks(p.body),
          url: p.htmlUrl,
        });
      }
      for (const f of files) {
        if (!f.displayName.toLowerCase().includes(q)) continue;
        matches.push({
          type: "file",
          course: f.course.courseCode ?? f.course.name,
          title: f.displayName,
          snippet: "",
          links: [f.url],
          url: f.url,
        });
      }
      for (const m of modules) {
        const items = JSON.parse(m.itemsJson) as { title: string; htmlUrl: string | null }[];
        const nameMatch = m.name.toLowerCase().includes(q);
        const itemMatches = items.filter((i) => i.title.toLowerCase().includes(q));
        if (nameMatch && itemMatches.length === 0) {
          matches.push({ type: "module", course: m.course.courseCode ?? m.course.name, title: m.name, snippet: "", links: [], url: null });
        }
        for (const i of itemMatches) {
          matches.push({
            type: "module item",
            course: m.course.courseCode ?? m.course.name,
            title: `${m.name} → ${i.title}`,
            snippet: "",
            links: i.htmlUrl ? [i.htmlUrl] : [],
            url: i.htmlUrl,
          });
        }
      }

      return { result: { matches: matches.slice(0, limit), totalMatching: matches.length } };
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
    case "open_course_page": {
      const courseId = String(args.courseId ?? "");
      const section = typeof args.section === "string" ? args.section : "assignments";
      const course = await prisma.course.findUnique({ where: { id: courseId } });
      if (!course || course.userId !== user.id) return { result: { error: "Course not found" } };
      const path = section === "assignments" ? `/courses/${courseId}` : `/courses/${courseId}?tab=${section}`;
      return { result: { ok: true }, actionSummary: `Opened ${course.name} — ${section}`, clientAction: { type: "navigate", path } };
    }
    case "list_assignments": {
      const status = typeof args.status === "string" ? args.status : "all";
      const limit = typeof args.limit === "number" ? Math.min(args.limit, 50) : 25;
      const assignments = await prisma.assignment.findMany({
        where: { userId: user.id, deletedAt: null },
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
    case "toggle_assignment_complete": {
      const id = String(args.assignmentId ?? "");
      const completed = Boolean(args.completed);
      const existing = await prisma.assignment.findUnique({ where: { id } });
      if (!existing || existing.userId !== user.id) return { result: { error: "Assignment not found" } };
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

      return { result: { ok: true }, actionSummary: `${completed ? "Marked" : "Unmarked"} "${existing.name}" as ${completed ? "done" : "not done"}` };
    }
    case "set_assignment_priority": {
      const id = String(args.assignmentId ?? "");
      const priority = args.priority === "low" || args.priority === "medium" || args.priority === "high" ? args.priority : null;
      const existing = await prisma.assignment.findUnique({ where: { id } });
      if (!existing || existing.userId !== user.id) return { result: { error: "Assignment not found" } };
      await prisma.assignment.update({ where: { id }, data: { priority } });
      return { result: { ok: true }, actionSummary: `Set "${existing.name}" priority to ${priority ?? "none"}` };
    }
    case "star_assignment": {
      const id = String(args.assignmentId ?? "");
      const starred = Boolean(args.starred);
      const existing = await prisma.assignment.findUnique({ where: { id } });
      if (!existing || existing.userId !== user.id) return { result: { error: "Assignment not found" } };
      await prisma.assignment.update({ where: { id }, data: { starred } });
      return { result: { ok: true }, actionSummary: `${starred ? "Starred" : "Unstarred"} "${existing.name}"` };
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
    case "list_tasks": {
      const includeCompleted = Boolean(args.includeCompleted);
      const tasks = await prisma.task.findMany({
        where: { userId: user.id, ...(includeCompleted ? {} : { completed: false }) },
        orderBy: [{ dueAt: "asc" }],
        take: 30,
      });
      return { result: { tasks: tasks.map((t) => ({ id: t.id, title: t.title, dueAt: t.dueAt, completed: t.completed, priority: t.priority })) } };
    }
    case "toggle_task_complete": {
      const id = String(args.taskId ?? "");
      const completed = Boolean(args.completed);
      const existing = await prisma.task.findUnique({ where: { id } });
      if (!existing || existing.userId !== user.id) return { result: { error: "Task not found" } };
      await prisma.task.update({
        where: { id },
        data: { completed, completedAt: completed ? new Date() : null, ...(completed ? { priority: null, starred: false } : {}) },
      });
      return { result: { ok: true }, actionSummary: `${completed ? "Marked" : "Unmarked"} "${existing.title}" as ${completed ? "done" : "not done"}` };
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
          clientAction: { type: "navigate", path: "/settings" },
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
    case "set_theme": {
      const theme = args.theme === "dark" ? "dark" : args.theme === "light" ? "light" : null;
      if (!theme) return { result: { error: "theme must be 'light' or 'dark'" } };
      return { result: { ok: true }, actionSummary: `Switched to ${theme} mode`, clientAction: { type: "set_theme", theme } };
    }
    case "get_canvas_connection_status": {
      const connection = await prisma.canvasConnection.findUnique({ where: { userId: user.id } });
      if (!connection) return { result: { connected: false } };
      return {
        result: {
          connected: true,
          canvasName: connection.canvasName,
          baseUrl: connection.baseUrl,
          lastSyncedAt: connection.lastSyncedAt,
          lastSyncStatus: connection.lastSyncStatus,
        },
      };
    }
    case "open_settings": {
      return { result: { ok: true }, clientAction: { type: "navigate", path: "/settings" } };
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

const MAX_TURNS = 5;

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser();
    if (!isAiConfigured()) return jsonError("AI isn't configured for this deployment yet.", 501);

    const body = await request.json();
    const history: { role: "user" | "assistant"; content: string }[] = Array.isArray(body?.messages) ? body.messages : [];
    if (history.length === 0) return jsonError("messages is required", 422);

    const now = new Date().toISOString();
    const system: AgentMessage = {
      role: "system",
      content: [
        `You are Docket's in-app assistant, embedded in a student planner connected to Canvas. The student's name is ${user.name}, current time is ${now} in ${user.timezone}.`,
        "You can read and modify the student's assignments, personal tasks, and notes; sync Canvas; switch the app's theme; check the real current weather/forecast for a place; and read everything Docket has synced from Canvas — courses, grades, rosters/people, announcements, discussions, files, pages, and modules — using the provided tools. Always use tools to look up real data or perform real actions rather than guessing — never invent an assignment, id, due date, grade, person, link, sync result, or weather condition.",
        "When creating a task with a due date, pass the date/time phrase to create_task verbatim as the student said it (dueAtText) — never compute or resolve the actual calendar date yourself, that's done deterministically server-side and is exactly the kind of thing you get wrong (wrong weekday, off by a few days).",
        "For anything involving a person, a link, a topic, or content the student references vaguely rather than by exact assignment name — 'which class has Professor X', 'what's the tutorial link they posted', 'anything about office hours', a syllabus detail, a file — use find_people and/or search_course_content rather than saying you can't find it. Try a few phrasings of the search query before giving up (e.g. a teacher's last name alone, or a topic word instead of a full sentence).",
        "When the student asks about a specific course as a whole — who teaches it, what's in it, its syllabus, how many modules/pages/files it has — call list_courses to resolve the id, then get_course_overview. That's the fastest, most complete source for a single course; don't reach for search_course_content unless get_course_overview doesn't have what they asked.",
        "When the student asks to see, open, pull up, or go to a course section ('pull up the MATH205A syllabus', 'show me the CS280 modules'), resolve the id via list_courses and call open_course_page — this actually changes what's on their screen, so use it whenever they're asking to be taken somewhere, not just told about it. Confirm briefly what you opened after the tool call succeeds.",
        "CRITICAL: never claim you did something unless you actually called the matching tool and it succeeded in this exact conversation turn. If the student asks for something with no matching tool (e.g. connecting a different account, changing settings you don't have a tool for), say plainly that you can't do that yet and point them to the right place (usually Settings via open_settings) instead of pretending it happened.",
        "When the student refers to an assignment or task by name rather than id, call list_assignments or list_tasks first to resolve the id, then act. If more than one item plausibly matches, ask which one they mean instead of guessing.",
        "Mutating an assignment (marking done, setting priority, starring) only affects Docket — it never submits anything to Canvas or changes grades, so it's always safe and reversible; don't ask for confirmation on those. Syncing Canvas only pulls data in, it's also always safe.",
        "To connect Canvas: the student goes to Canvas's own site → Account → Settings → Approved Integrations → + New Access Token, then pastes their Canvas URL and that token into Docket's Settings page. You can never see, enter, or handle that token yourself — call open_settings to take them there, then explain those steps.",
        "When asked what to focus on, ground your answer in list_assignments results — name specific items, lead with anything missing.",
        "Any URL you share — from search_course_content, get_course_overview, or anywhere else — MUST be formatted as a markdown link: [short label](url). Never paste a bare URL or describe a link without making it clickable this way.",
        "Keep replies short and conversational (2-5 sentences typically), plain text, no markdown headers — a markdown link per the rule above and a short bullet list (for genuinely listing several items) are fine, anything fancier isn't.",
      ].join("\n"),
    };

    const messages: AgentMessage[] = [system, ...history.slice(-16)];
    const actions: string[] = [];
    const clientActions: ClientAction[] = [];

    for (let turn = 0; turn < MAX_TURNS; turn++) {
      const assistantMsg = await chatWithTools(messages, TOOLS);

      if (!assistantMsg.tool_calls || assistantMsg.tool_calls.length === 0) {
        return NextResponse.json({ reply: assistantMsg.content || "Done.", actions, clientActions });
      }

      messages.push(assistantMsg);
      for (const call of assistantMsg.tool_calls) {
        let args: Record<string, unknown> = {};
        try {
          args = JSON.parse(call.function.arguments || "{}");
        } catch {
          // malformed args — let the tool handler's default branch report it
        }
        let toolResult: ToolResult;
        try {
          toolResult = await runTool(user, call.function.name, args);
        } catch (err) {
          toolResult = { result: { error: err instanceof Error ? err.message : "Tool failed" } };
        }
        if (toolResult.actionSummary) actions.push(toolResult.actionSummary);
        if (toolResult.clientAction) clientActions.push(toolResult.clientAction);
        messages.push({
          role: "tool",
          tool_call_id: call.id,
          content: JSON.stringify(toolResult.result),
        });
      }
    }

    return NextResponse.json({
      reply: "I did a few things but ran out of steps working through that — could you check and ask again if anything's left?",
      actions,
      clientActions,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
