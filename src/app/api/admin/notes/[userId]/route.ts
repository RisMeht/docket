import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin";
import { handleApiError, jsonError } from "@/lib/api-helpers";
import { adminTablesReady } from "@/lib/admin-tables";

const schema = z.object({ note: z.string().max(5000).optional(), tags: z.array(z.string().trim().min(1).max(24)).max(12).optional() });

/** The admin's private note and tags about one student. */
export async function PUT(request: NextRequest, ctx: { params: Promise<{ userId: string }> }) {
  try {
    await requireAdmin();
    if (!(await adminTablesReady())) return jsonError("Admin tables aren't ready", 503);
    const { userId } = await ctx.params;
    const body = schema.parse(await request.json());
    const data = { ...(body.note !== undefined ? { note: body.note } : {}), ...(body.tags ? { tags: JSON.stringify([...new Set(body.tags)]) } : {}) };
    const row = await prisma.adminUserNote.upsert({ where: { userId }, create: { userId, note: body.note ?? "", tags: JSON.stringify(body.tags ?? []) }, update: data });
    return NextResponse.json({ note: row.note, tags: JSON.parse(row.tags) });
  } catch (err) {
    return handleApiError(err);
  }
}
