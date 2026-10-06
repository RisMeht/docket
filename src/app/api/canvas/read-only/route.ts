import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser, handleApiError } from "@/lib/api-helpers";
import { readOnlyFromJson } from "@/lib/canvas/read-only";

/** The "Don't change anything on Canvas" setting for this account. */
export async function GET() {
  try {
    const user = await requireUser();
    return NextResponse.json({ readOnly: readOnlyFromJson(user.workspaceEmoji) });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PUT(request: NextRequest) {
  try {
    const user = await requireUser();
    const { readOnly } = z.object({ readOnly: z.boolean() }).parse(await request.json());
    // Merge into the settings JSON so the other keys there survive.
    let raw: Record<string, unknown> = {};
    try {
      const parsed: unknown = JSON.parse(user.workspaceEmoji ?? "null");
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) raw = parsed as Record<string, unknown>;
    } catch {}
    if (readOnly) raw.canvasReadOnly = true;
    else delete raw.canvasReadOnly;
    await prisma.user.update({ where: { id: user.id }, data: { workspaceEmoji: Object.keys(raw).length ? JSON.stringify(raw) : null } });
    return NextResponse.json({ readOnly });
  } catch (err) {
    return handleApiError(err);
  }
}
