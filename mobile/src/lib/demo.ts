/*
 * Demo data for checking the app's screens in the Simulator without a real
 * account (Google sign-in needs a person). Only a development build started
 * with EXPO_PUBLIC_DEMO=1 uses it; release builds never include the switch.
 * Shapes match Docket's API responses.
 */
import type { Assignment, Course, Task } from "./types";

const H = 3_600_000;
const D = 24 * H;

function at(days: number, hour: number, minute = 0): string {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + days);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
}

const course = (id: string, name: string, code: string, color: string, grade: string | null, score: number | null): Course => ({
  id,
  name,
  courseCode: code,
  color,
  isActive: true,
  archived: false,
  currentGrade: grade,
  currentScore: score,
});

const COURSES: Course[] = [
  course("c1", "AP Biology", "AP Biology", "#34a853", "A-", 91.4),
  course("c2", "English 10", "English 10", "#e8710a", "B+", 88.2),
  course("c3", "Precalculus Honors", "Precalculus Honors", "#4285f4", "A", 95.1),
  course("c4", "World History", "World History", "#a142f4", "B", 84.7),
  course("c5", "Spanish III", "Spanish III", "#e52592", "A", 96.3),
  course("c6", "Computer Science", "Computer Science", "#12b5cb", null, null),
];

let n = 0;
function a(c: number, name: string, dueAt: string | null, status: Assignment["status"], extra: Partial<Assignment> = {}): Assignment {
  n += 1;
  const co = COURSES[c];
  return {
    id: `a${n}`,
    courseId: co.id,
    course: co,
    name,
    htmlUrl: "https://canvas.instructure.com",
    pointsPossible: 20,
    submissionTypes: ["online_upload"],
    dueAt,
    lockAt: null,
    submissionStatus: status === "completed" ? "submitted" : null,
    submittedAt: status === "completed" ? at(-1, 20) : null,
    grade: null,
    score: null,
    priority: null,
    completedOverride: null,
    hidden: false,
    status,
    ...extra,
  };
}

const ASSIGNMENTS: Assignment[] = [
  a(1, "Reading response: chapters 4 to 6", at(-2, 23, 59), "missing"),
  a(3, "Primary source analysis", at(-1, 15, 0), "overdue", { submissionTypes: ["online_text_entry"] }),
  a(0, "Cell respiration lab report", at(0, 23, 59), "due_today", { priority: "high", pointsPossible: 50 }),
  a(2, "Problem set 7.3: inverse functions", at(0, 15, 30), "due_today", { submissionTypes: ["online_upload", "online_url"] }),
  a(4, "Vocabulario: unidad 5", at(0, 8, 0), "completed", { submittedAt: at(0, 7, 40), submissionStatus: "submitted" }),
  a(1, "Thesis statement draft", at(1, 23, 59), "upcoming", { submissionTypes: ["online_text_entry"] }),
  a(5, "Loops practice in Python", at(1, 9, 0), "upcoming", { submissionTypes: ["online_url"] }),
  a(2, "Unit 7 quiz", at(2, 10, 0), "upcoming", { submissionTypes: ["online_quiz"], pointsPossible: 40 }),
  a(3, "Industrial revolution timeline", at(3, 23, 59), "upcoming"),
  a(0, "Photosynthesis worksheet", at(4, 23, 59), "upcoming", { submissionTypes: ["on_paper"] }),
  a(4, "Presentación oral", at(6, 12, 0), "upcoming", { starred: true, pointsPossible: 100 }),
  a(1, "Essay: The Things They Carried", at(9, 23, 59), "upcoming", { pointsPossible: 100 }),
  a(2, "Chapter 7 test", at(11, 9, 0), "upcoming", { submissionTypes: ["on_paper"], pointsPossible: 100 }),
  a(0, "Enzymes lab", at(-5, 23, 59), "completed", { score: 47, pointsPossible: 50, grade: "47", submissionStatus: "graded" }),
  a(2, "Problem set 7.2", at(-3, 15, 30), "completed", { score: 19, grade: "19", submissionStatus: "graded" }),
  a(3, "Map quiz", at(-4, 10, 0), "completed", { score: 16, grade: "16", submissionStatus: "graded" }),
];

const TASKS: Task[] = [
  { id: "t1", title: "Email Ms. Rivera about the field trip form", description: null, dueAt: at(0, 17, 0), completed: false, priority: "medium", courseId: "c4", createdAt: at(-2, 9), completedAt: null, subtasks: [] },
  { id: "t2", title: "Study flashcards for the Spanish quiz", description: null, dueAt: at(0, 20, 0), completed: false, priority: null, courseId: "c5", createdAt: at(-1, 9), completedAt: null, subtasks: [] },
  { id: "t3", title: "Buy a graphing calculator", description: null, dueAt: at(2, 18, 0), completed: false, priority: "low", courseId: null, createdAt: at(-3, 9), completedAt: null, subtasks: [] },
  { id: "t4", title: "Outline the history project", description: null, dueAt: at(-1, 18, 0), completed: true, priority: null, courseId: "c4", createdAt: at(-4, 9), completedAt: at(-1, 17), subtasks: [] },
];

const THREADS = [
  {
    id: "m1",
    subject: "Lab report rubric",
    preview: "Hi everyone, I attached the rubric for Friday's lab. Please read the section on data tables before you start.",
    participants: ["Dr. Okafor"],
    workflowState: "unread",
    contextName: "AP Biology",
    lastMessageAt: new Date(Date.now() - 2 * H).toISOString(),
    course: { id: "c1", name: "AP Biology", color: "#34a853" },
    messages: [
      { id: "mm1", author: "Dr. Okafor", body: "Hi everyone, I attached the rubric for Friday's lab. Please read the section on data tables before you start.", createdAt: new Date(Date.now() - 2 * H).toISOString(), attachments: [{ name: "Lab rubric.pdf", url: "https://example.com" }] },
    ],
  },
  {
    id: "m2",
    subject: "Essay extension",
    preview: "Thanks for asking. You can have until Monday.",
    participants: ["Mr. Chen", "Alex Park"],
    workflowState: "read",
    contextName: "English 10",
    lastMessageAt: new Date(Date.now() - 1.2 * D).toISOString(),
    course: { id: "c2", name: "English 10", color: "#e8710a" },
    messages: [
      { id: "mm2", author: "Alex Park", body: "Could I have one more day for the essay? I have two tests on Friday.", createdAt: new Date(Date.now() - 1.4 * D).toISOString(), attachments: [] },
      { id: "mm3", author: "Mr. Chen", body: "Thanks for asking. You can have until Monday.", createdAt: new Date(Date.now() - 1.2 * D).toISOString(), attachments: [] },
    ],
  },
];

const TOPICS = [
  { id: "u1", title: "Quiz moved to Wednesday", message: "<p>Because of the assembly, the unit 7 quiz is now on Wednesday. Same material.</p>", htmlUrl: null, authorName: "Ms. Lopez", isAnnouncement: true, postedAt: new Date(Date.now() - 5 * H).toISOString(), course: COURSES[2] },
  { id: "u2", title: "Field trip forms due Friday", message: "<p>Bring the signed form to class by Friday.</p>", htmlUrl: null, authorName: "Ms. Rivera", isAnnouncement: true, postedAt: new Date(Date.now() - 1.5 * D).toISOString(), course: COURSES[3] },
];

const EVENTS = [
  { id: "e1", title: "Cross country practice", startAt: at(0, 16, 0), endAt: at(0, 17, 30), allDay: false, location: "Track", notes: null, color: "#f97316" },
  { id: "e2", title: "Study group", startAt: at(1, 19, 0), endAt: at(1, 20, 0), allDay: false, location: "Library", notes: null, color: "#8b5cf6" },
  { id: "e3", title: "No school: teacher workday", startAt: at(5, 0, 0), endAt: at(5, 23, 59), allDay: true, location: null, notes: null, color: "#16a34a" },
];

const look = { theme: "light" as const, auto: true, scene: "horizon", accent: null };

function rewardsState() {
  return {
    startedAt: new Date(Date.now() - 40 * D).toISOString(),
    spent: 120,
    unlocked: [],
    equipped: {},
    prefs: { enabled: true },
    freezes: 1,
    frozenDays: [],
    awarded: [],
    celebratedLevel: 0,
  };
}

/** Answers an API call from the demo data. Writes succeed and change nothing. */
export function demoApi(path: string, method = "GET"): unknown {
  const p = path.split("?")[0];
  if (method !== "GET") {
    if (p === "/api/tasks") return { task: { ...TASKS[0], id: `t${Date.now()}`, completed: false } };
    if (p.startsWith("/api/tasks/")) return { next: null };
    if (p === "/api/canvas/connect") return { canvasName: "Alex Park" };
    if (p === "/api/user/calendar-feed") return { url: "https://docketplanner.me/api/calendar-feed/demo.ics" };
    return { ok: true, state: rewardsState() };
  }
  switch (p) {
    case "/api/auth/me":
      return {
        user: { id: "demo", name: "Alex Park", email: "alex@example.com", timezone: Intl.DateTimeFormat().resolvedOptions().timeZone, look },
        canvasConnection: { baseUrl: "https://school.instructure.com", canvasName: "Alex Park", lastSyncedAt: new Date(Date.now() - 12 * 60_000).toISOString(), lastSyncStatus: "success", lastSyncError: null, tokenExpiresAt: null, connectionSource: "token" },
        googleCalendarConnection: null,
      };
    case "/api/assignments":
      return { assignments: ASSIGNMENTS };
    case "/api/tasks":
      return { tasks: TASKS };
    case "/api/courses":
      return { courses: COURSES };
    case "/api/inbox":
      return { threads: THREADS };
    case "/api/discussions":
      return { topics: TOPICS };
    case "/api/events":
      return { events: EVENTS, enabled: true };
    case "/api/canvas/events":
      return { events: [{ id: "ce1", title: "Unit 7 review session", startAt: at(1, 12, 15), endAt: at(1, 12, 50), allDay: false, locationName: "Room 204", course: COURSES[2] }] };
    case "/api/ics-calendars/events":
      return { events: [], failed: [] };
    case "/api/rewards":
      return { state: rewardsState(), shared: false };
    case "/api/user/calendar-feed":
      return { url: null };
    case "/api/ics-calendars":
      return { connections: [] };
    default:
      if (p.endsWith("/submissions")) {
        return { attempts: [{ attempt: 1, submittedAt: at(-5, 21), late: false, type: "online_upload", body: null, url: null, files: [{ id: 1, name: "Enzymes lab - Alex Park.pdf", url: "https://example.com" }] }], comments: [{ id: 1, mine: false, author: "Dr. Okafor", body: "Strong analysis. Label your graph axes with units next time.", createdAt: at(-3, 16) }] };
      }
      if (p.startsWith("/api/assignments/")) {
        return {
          description:
            "<h3>Overview</h3><p>Write up the cellular respiration lab you ran in class. Use the data your group collected on yeast fermentation at three temperatures.</p><h3>What to include</h3><ul><li>A clear hypothesis and the variables you controlled</li><li>A data table and one graph of CO<sub>2</sub> output over time</li><li>Two paragraphs analysing your results against your hypothesis</li><li>Sources of error and one change you would make</li></ul><p>Submit one PDF. See the <a href=\"https://example.com/rubric\">lab rubric</a> and the <a href=\"https://example.com/sample\">sample report</a>.</p>",
          submission: null,
        };
      }
      return {};
  }
}
