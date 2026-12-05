// Shapes returned by Docket's web API (src/app/api/* in the Next.js app).
// Dates arrive as ISO strings.

export type AssignmentStatus = "completed" | "excused" | "missing" | "overdue" | "due_today" | "upcoming" | "no_due_date";

export interface Course {
  id: string;
  name: string;
  courseCode: string | null;
  color: string;
  isActive: boolean;
  archived: boolean;
  currentGrade: string | null;
  currentScore: number | null;
  badgeLabel?: string | null;
}

export interface Assignment {
  id: string;
  courseId: string;
  course: Course;
  name: string;
  htmlUrl: string | null;
  pointsPossible: number | null;
  submissionTypes: string[];
  dueAt: string | null;
  lockAt: string | null;
  submissionStatus: string | null;
  submittedAt: string | null;
  grade: string | null;
  score: number | null;
  priority: "low" | "medium" | "high" | null;
  completedOverride: boolean | null;
  hidden: boolean;
  status: AssignmentStatus;
  completedAt?: string | null;
  excused?: boolean;
  starred?: boolean;
  unlockAt?: string | null;
}

export interface Task {
  id: string;
  title: string;
  description: string | null;
  dueAt: string | null;
  completed: boolean;
  priority: "low" | "medium" | "high" | null;
  courseId: string | null;
  completedAt?: string | null;
  createdAt?: string;
  starred?: boolean;
  estimateMinutes?: number | null;
  focusMinutes?: number | null;
  subtasks?: { id: string; title: string; done: boolean }[];
}

export interface CanvasConnection {
  baseUrl: string;
  canvasName: string | null;
  lastSyncedAt: string | null;
  lastSyncStatus: string | null;
  lastSyncError: string | null;
  tokenExpiresAt: string | null;
  connectionSource: string | null;
}

export interface GoogleCalendarConnection {
  googleEmail: string | null;
}

/** One thing on the calendar that isn't an assignment or a task. */
export interface CalEvent {
  id: string;
  title: string;
  start: string;
  end: string | null;
  allDay: boolean;
  location: string | null;
  color: string;
  /** "Docket", "Canvas", "Google" or the linked calendar's name. */
  source: string;
  url?: string | null;
}

export interface Me {
  id: string;
  name: string;
  email: string;
  timezone: string;
  look?: import("./look").Look | null;
}
