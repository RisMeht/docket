import { NextRequest, NextResponse } from "next/server";
import { requireUser, handleApiError, jsonError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";
import { driveFor } from "@/lib/google-docs";

async function ownAssignment(userId: string, id: string) {
  const a = await prisma.assignment.findUnique({ where: { id }, select: { id: true, userId: true, name: true, course: { select: { courseCode: true, name: true } } } });
  return a && a.userId === userId ? a : null;
}

/** The Doc Docket made for this assignment, with how much is written. */
export async function GET(_request: NextRequest, ctx: RouteContext<"/api/google-docs/assignments/[id]">) {
  try {
    const user = await requireUser();
    const { id } = await ctx.params;
    if (!(await ownAssignment(user.id, id))) return jsonError("Not found", 404);
    const drive = await driveFor(user.id);
    const doc = await drive.findForAssignment(id);
    if (!doc) return NextResponse.json({ doc: null });
    return NextResponse.json({ doc: { ...doc, words: await drive.wordCount(doc.id) } });
  } catch (err) {
    return handleApiError(err);
  }
}

/** Creates the Doc, named after the assignment, or returns the one that
 * already exists so a double tap never makes two. */
export async function POST(_request: NextRequest, ctx: RouteContext<"/api/google-docs/assignments/[id]">) {
  try {
    const user = await requireUser();
    const { id } = await ctx.params;
    const a = await ownAssignment(user.id, id);
    if (!a) return jsonError("Not found", 404);
    const drive = await driveFor(user.id);
    const existing = await drive.findForAssignment(id);
    if (existing) return NextResponse.json({ doc: { ...existing, words: await drive.wordCount(existing.id) } });
    const course = a.course.courseCode ?? a.course.name;
    const doc = await drive.createForAssignment(id, course ? `${a.name} (${course})` : a.name);
    return NextResponse.json({ doc: { ...doc, words: 0 } });
  } catch (err) {
    return handleApiError(err);
  }
}
