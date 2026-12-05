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
}

export interface Task {
  id: string;
  title: string;
  description: string | null;
  dueAt: string | null;
  completed: boolean;
  priority: "low" | "medium" | "high" | null;
  courseId: string | null;
}

export interface Me {
  id: string;
  name: string;
  email: string;
  timezone: string;
  look?: import("./look").Look | null;
}
