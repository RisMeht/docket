import { batchable, batchFetch } from "@/lib/batch-fetch";
import type { AssignmentStatus } from "@/lib/status";

export interface CourseDTO {
  id: string;
  canvasId: string;
  name: string;
  courseCode: string | null;
  /** Per-user text shown only in the class's square badge. */
  badgeLabel?: string | null;
  term: string | null;
  isActive: boolean;
  color: string;
  archived: boolean;
  currentGrade: string | null;
  currentScore: number | null;
  finalGrade: string | null;
  finalScore: number | null;
  syllabusBody: string | null;
  /** The list sends this instead of the syllabus itself. */
  hasSyllabus?: boolean;
  _count?: { assignments: number };
}

export interface AssignmentDTO {
  id: string;
  courseId: string;
  course: CourseDTO;
  canvasId: string;
  name: string;
  description: string | null;
  htmlUrl: string | null;
  pointsPossible: number | null;
  submissionTypes: string[];
  dueAt: string | null;
  lockAt: string | null;
  unlockAt: string | null;
  workflowState: string;
  submissionStatus: string | null;
  submittedAt: string | null;
  grade: string | null;
  score: number | null;
  excused: boolean;
  missingFlag: boolean;
  late: boolean;
  starred: boolean;
  priority: "low" | "medium" | "high" | null;
  completedOverride: boolean | null;
  completedAt: string | null;
  personalNotes: string | null;
  listId: string | null;
  reminderAt: string | null;
  hidden: boolean;
  /** The student's own guess at how long it takes, and the day they plan to
   * work on it (YYYY-MM-DD). Docket-only, never sent to Canvas. */
  estimateMinutes?: number | null;
  plannedFor?: string | null;
  status: AssignmentStatus;
}

export interface TaskDTO {
  id: string;
  title: string;
  description: string | null;
  dueAt: string | null;
  completed: boolean;
  completedAt: string | null;
  starred: boolean;
  priority: "low" | "medium" | "high" | null;
  listId: string | null;
  createdAt: string;
  subtasks: { id: string; title: string; done: boolean; minutes?: number | null }[];
  courseId: string | null;
  reminderAt: string | null;
  repeat: "daily" | "weekdays" | "weekly" | "biweekly" | "monthly" | null;
  estimateMinutes: number | null;
  focusMinutes: number | null;
  links: { id: string; url: string; title: string | null }[];
  /** "doing" = In progress. Cleared when the task is done. */
  status: "doing" | null;
}

export interface ListDTO {
  id: string;
  name: string;
  color: string;
  icon: string | null;
}

export interface NoteDTO {
  id: string;
  title: string;
  body: string;
  courseId: string | null;
  course?: CourseDTO | null;
  pinned: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface DiscussionTopicDTO {
  id: string;
  courseId: string;
  course: CourseDTO;
  canvasId: string;
  title: string;
  message: string | null;
  htmlUrl: string | null;
  authorName: string | null;
  isAnnouncement: boolean;
  postedAt: string | null;
  discussionType: string | null;
}

export interface CoursePersonDTO {
  id: string;
  courseId: string;
  canvasId: string;
  name: string;
  sortableName: string | null;
  avatarUrl: string | null;
  role: string | null;
}

export interface CourseFileDTO {
  id: string;
  courseId: string;
  canvasId: string;
  displayName: string;
  url: string;
  contentType: string | null;
  size: number | null;
  canvasUpdatedAt: string | null;
}

export interface CourseModuleItemDTO {
  moduleItemId: number;
  title: string;
  type: string;
  htmlUrl: string | null;
  position: number;
  published: boolean;
  contentId: number | null;
  completionRequirementType: string | null;
  completionDone: boolean | null;
}

export interface CourseModuleDTO {
  id: string;
  courseId: string;
  canvasId: string;
  name: string;
  position: number | null;
  state: string | null;
  items: CourseModuleItemDTO[];
}

export interface CoursePageDTO {
  id: string;
  courseId: string;
  canvasId: string;
  title: string;
  body: string | null;
  htmlUrl: string | null;
  published: boolean;
  canvasUpdatedAt: string | null;
}

export const fetcher = (url: string, options?: RequestInit) =>
  // Plain reads of quick data share one request with others asked for at
  // the same moment (see lib/batch-fetch).
  !options && batchable(url) ? batchFetch(url) : fetch(url, options).then((res) => {
    if (!res.ok) throw new Error(`Request failed: ${res.status}`);
    return res.json();
  });
