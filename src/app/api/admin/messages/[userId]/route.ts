import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin";
import { handleApiError } from "@/lib/api-helpers";
import { adminTablesReady } from "@/lib/admin-tables";

/** One conversation; opening it marks the student's replies read. */
export async function GET(_req: Request, ctx: { params: Promise<{ userId: string }> }) {
  try {
    await requireAdmin();
    const { userId } = await ctx.params;
    if (!(await adminTablesReady())) return NextResponse.json({ messages: [] });
    await prisma.adminMessage.updateMany({ where: { userId, fromAdmin: false, readAt: null }, data: { readAt: new Date() } });
    const messages = await prisma.adminMessage.findMany({ where: { userId }, orderBy: { createdAt: "asc" }, take: 300 });
    return NextResponse.json({ messages });
  } catch (err) {
    return handleApiError(err);
  }
}
