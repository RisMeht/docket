import { NextRequest, NextResponse } from "next/server";
import { requireUser, handleApiError, jsonError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";
import { courseUpdateSchema } from "@/lib/validations";
import { courseCodeOverrides } from "@/lib/workspace-appearance";

export async function PATCH(request: NextRequest, ctx: RouteContext<"/api/courses/[id]">) {
  try {
    const user = await requireUser();
    const { id } = await ctx.params;
    const body = courseUpdateSchema.parse(await request.json());
    const existing = await prisma.course.findUnique({ where: { id } });
    if (!existing || existing.userId !== user.id) return jsonError("Not found", 404);
    const { courseCode, ...courseFields } = body;
    const course = await prisma.course.update({ where: { id }, data: { ...courseFields, ...(courseCode !== undefined ? { courseCode } : {}) } });
    if (courseCode !== undefined) {
      const owner = await prisma.user.findUnique({ where: { id: existing.userId }, select: { workspaceEmoji: true } });
      let raw: Record<string, unknown> = {};
      try {
        const parsed: unknown = JSON.parse(owner?.workspaceEmoji ?? "null");
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) raw = parsed as Record<string, unknown>;
      } catch {}
      const overrides = courseCodeOverrides(owner?.workspaceEmoji);
      if (courseCode === null || courseCode === "") delete overrides[id];
      else overrides[id] = courseCode;
      if (Object.keys(overrides).length) raw.courseCodeOverrides = overrides;
      else delete raw.courseCodeOverrides;
      await prisma.user.update({ where: { id: existing.userId }, data: { workspaceEmoji: Object.keys(raw).length ? JSON.stringify(raw) : null } });
    }
    return NextResponse.json({ course });
  } catch (err) {
    return handleApiError(err);
  }
}
