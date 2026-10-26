import { NextResponse } from "next/server";
import { requireUser, handleApiError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";
import { classifyAssignment, type AssignmentStatus } from "@/lib/status";
import { assignmentInsights } from "@/lib/assignment-insights";
import { DateTime } from "luxon";

export async function GET() {
  try {
    const user = await requireUser();
    const rows = await prisma.assignment.findMany({
      where: { userId: user.id, deletedAt: null, hidden: false, course: { isActive: true, archived: false } },
      select: { courseId: true, dueAt: true, pointsPossible: true, submissionTypes: true, submissionStatus: true, submittedAt: true, completedOverride: true, excused: true, missingFlag: true, course: { select: { name: true, color: true } } },
    });

    const assignments = rows.map((a) => {
      const submissionTypes = JSON.parse(a.submissionTypes) as string[];
      const status: AssignmentStatus = classifyAssignment({ ...a, submissionTypes }, user.timezone);
      return { ...a, status };
    });

    const summary = assignmentInsights(assignments);

    // Workload: assignments due per week, 3 weeks back through 4 weeks ahead.
    const now = DateTime.now().setZone(user.timezone);
    const weekStart = now.startOf("week").minus({ weeks: 3 });
    const workload: { weekStart: string; label: string; count: number; pointsPossible: number }[] = [];
    for (let i = 0; i < 8; i++) {
      const start = weekStart.plus({ weeks: i });
      const end = start.plus({ weeks: 1 });
      const inWeek = assignments.filter((a) => {
        if (!a.dueAt) return false;
        const due = DateTime.fromJSDate(a.dueAt, { zone: "utc" }).setZone(user.timezone);
        return due >= start && due < end;
      });
      workload.push({
        weekStart: start.toISODate() ?? "",
        label: start.toFormat("LLL d"),
        count: inWeek.length,
        pointsPossible: inWeek.reduce((sum, a) => sum + (a.pointsPossible ?? 0), 0),
      });
    }

    const byCourse = new Map<string, { courseId: string; name: string; color: string; total: number; completed: number }>();
    for (const a of assignments) {
      const key = a.courseId;
      if (!byCourse.has(key)) {
        byCourse.set(key, { courseId: key, name: a.course.name, color: a.course.color, total: 0, completed: 0 });
      }
      const entry = byCourse.get(key)!;
      entry.total++;
      if (a.status === "completed") entry.completed++;
    }

    return NextResponse.json({
      ...summary,
      workload,
      byCourse: [...byCourse.values()],
    });
  } catch (err) {
    return handleApiError(err);
  }
}
