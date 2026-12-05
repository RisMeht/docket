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
  term?: string | null;
  canvasId?: string;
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
  completedAt?: string | null;
  hidden: boolean;
  status: AssignmentStatus;
  starred?: boolean;
  personalNotes?: string | null;
  listId?: string | null;
  reminderAt?: string | null;
  excused?: boolean;
  missingFlag?: boolean;
  late?: boolean;
  unlockAt?: string | null;
  description?: string | null;
  canvasId?: string;
  estimateMinutes?: number | null;
  plannedFor?: string | null;
}

export interface Subtask {
  id: string;
  title: string;
  done: boolean;
  minutes?: number | null;
}

export interface TaskLink {
  id: string;
  url: string;
  title?: string | null;
}

export type Repeat = "daily" | "weekdays" | "weekly" | "biweekly" | "monthly";

export interface Task {
  id: string;
  title: string;
  description: string | null;
  dueAt: string | null;
  completed: boolean;
  completedAt?: string | null;
  priority: "low" | "medium" | "high" | null;
  courseId: string | null;
  starred?: boolean;
  listId?: string | null;
  subtasks?: Subtask[];
  reminderAt?: string | null;
  repeat?: Repeat | null;
  estimateMinutes?: number | null;
  focusMinutes?: number | null;
  links?: TaskLink[];
  status?: "doing" | null;
  createdAt?: string;
}

/** Fields a task can be created or edited with (same as the website). */
export type TaskInput = Partial<Pick<Task, "title" | "description" | "dueAt" | "priority" | "courseId" | "starred" | "listId" | "subtasks" | "reminderAt" | "repeat" | "estimateMinutes" | "links" | "status">> & { addFocusMinutes?: number };

/** Docket-only fields a student can change on an assignment. */
export type AssignmentInput = Partial<Pick<Assignment, "starred" | "priority" | "completedOverride" | "personalNotes" | "listId" | "reminderAt" | "hidden">> & { estimateMinutes?: number | null; plannedFor?: string | null };

export interface List {
  id: string;
  name: string;
  color: string;
  icon: string | null;
}

export interface Me {
  id: string;
  name: string;
  email: string;
  timezone: string;
  look?: import("./look").Look | null;
  emailNotificationsEnabled?: boolean;
  weeklySummaryEnabled?: boolean;
  notificationEmail?: string | null;
}
