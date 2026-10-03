import { NextRequest, NextResponse } from "next/server";
import { requireUser, handleApiError, jsonError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";
import { z } from "zod";
import { classBadgeLabels } from "@/lib/workspace-appearance";

const coursePatchSchema = z.object({
  color: z.string().regex(/^#[0-9a-f]{6}$/i).optional(),
  badgeLabel: z.string().trim().max(20).optional(),
}).strict();

export async function PATCH(request: NextRequest, ctx: RouteContext<"/api/courses/[id]">) {
  try {
    const user = await requireUser();
    const { id } = await ctx.params;
    const body = coursePatchSchema.parse(await request.json());
    const existing = await prisma.course.findUnique({ where: { id } });
    if (!existing || existing.userId !== user.id) return jsonError("Not found", 404);
    const { color, badgeLabel } = body;
    const course = color === undefined
      ? existing
      : await prisma.course.update({ where: { id }, data: { color } });
    if (badgeLabel !== undefined) {
      let raw: Record<string, unknown> = {};
      try {
        const parsed: unknown = JSON.parse(user.workspaceEmoji ?? "null");
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) raw = parsed as Record<string, unknown>;
      } catch {}
      const labels = classBadgeLabels(user.workspaceEmoji);
      if (!badgeLabel) delete labels[id];
      else labels[id] = badgeLabel;
      if (Object.keys(labels).length) raw.classBadgeLabels = labels;
      else delete raw.classBadgeLabels;
      await prisma.user.update({ where: { id: user.id }, data: { workspaceEmoji: Object.keys(raw).length ? JSON.stringify(raw) : null } });
    }
    return NextResponse.json({ course: { ...course, badgeLabel: badgeLabel || course.courseCode } });
  } catch (err) {
    return handleApiError(err);
  }
}
