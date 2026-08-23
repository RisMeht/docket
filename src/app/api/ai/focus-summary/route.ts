import { NextResponse } from "next/server";
import { DateTime } from "luxon";
import { requireUser, handleApiError, jsonError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";
import { classifyAssignment } from "@/lib/status";
import { isAiConfigured, generateFocusSummary, type FocusItem } from "@/lib/ai";

export const maxDuration = 30;

export async function POST() {
  try {
    const user = await requireUser();
    if (!isAiConfigured()) return jsonError("AI isn't configured on this deployment.", 501);

    const now = DateTime.now().setZone(user.timezone);
    const windowEnd = now.plus({ days: 7 });

    const [rows, tasks] = await Promise.all([
      prisma.assignment.findMany({ where: { userId: user.id, deletedAt: null }, include: { course: true } }),
      prisma.task.findMany({ where: { userId: user.id, completed: false } }),
    ]);

    const items: FocusItem[] = [];
    for (const a of rows) {
      const submissionTypes = JSON.parse(a.submissionTypes) as string[];
      const status = classifyAssignment({ ...a, submissionTypes }, user.timezone);
      if (status === "missing") {
        items.push({ name: a.name, course: a.course.name, dueAt: a.dueAt?.toISOString() ?? null, status, points: a.pointsPossible });
      } else if ((status === "due_today" || status === "upcoming") && a.dueAt) {
        const due = DateTime.fromJSDate(a.dueAt, { zone: "utc" }).setZone(user.timezone);
        if (due <= windowEnd) {
          items.push({ name: a.name, course: a.course.name, dueAt: a.dueAt.toISOString(), status, points: a.pointsPossible });
        }
      }
    }
    for (const t of tasks) {
      if (t.dueAt) {
        const due = DateTime.fromJSDate(t.dueAt, { zone: "utc" }).setZone(user.timezone);
        if (due > windowEnd) continue;
      }
      items.push({ name: t.title, course: "Personal task", dueAt: t.dueAt?.toISOString() ?? null, status: "task", points: null });
    }

    if (items.length === 0) {
      return NextResponse.json({ summary: "Nothing urgent on your plate right now — a good time to get ahead on something, or just take the win." });
    }

    const summary = await generateFocusSummary(items, DateTime.now().toISO() ?? "", user.timezone);
    return NextResponse.json({ summary });
  } catch (err) {
    return handleApiError(err);
  }
}
