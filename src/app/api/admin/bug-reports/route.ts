import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin";
import { handleApiError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    await requireAdmin();
    const reports = await prisma.bugReport.findMany({
      orderBy: [{ resolvedAt: "asc" }, { createdAt: "desc" }],
      include: { user: { select: { name: true, email: true } } },
    });
    return NextResponse.json({
      reports: reports.map((r) => ({
        id: r.id,
        message: r.message,
        pageUrl: r.pageUrl,
        createdAt: r.createdAt,
        resolvedAt: r.resolvedAt,
        from: `${r.user.name} (${r.user.email})`,
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
