import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin";
import { handleApiError } from "@/lib/api-helpers";
import { adminTablesReady } from "@/lib/admin-tables";

export async function GET() {
  try {
    await requireAdmin();
    if (!(await adminTablesReady())) return NextResponse.json({ entries: [] });
    const entries = await prisma.adminAudit.findMany({ orderBy: { at: "desc" }, take: 200 });
    const names = await prisma.user.findMany({ where: { id: { in: [...new Set(entries.map((e) => e.targetUserId).filter(Boolean) as string[])] } }, select: { id: true, name: true } });
    return NextResponse.json({ entries: entries.map((e) => ({ ...e, target: names.find((n) => n.id === e.targetUserId)?.name ?? null })) });
  } catch (err) {
    return handleApiError(err);
  }
}
