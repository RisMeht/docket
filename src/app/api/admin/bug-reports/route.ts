import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin";
import { handleApiError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";
import { flagKey, readMeta, splitLegacy } from "@/lib/feedback";

/** Every report with its kind, severity, area, device and status. */
export async function GET() {
  try {
    await requireAdmin();
    const reports = await prisma.bugReport.findMany({
      orderBy: { createdAt: "desc" },
      take: 500,
      include: { user: { select: { id: true, name: true, email: true } } },
    });
    const flags = reports.length ? await prisma.siteFlag.findMany({ where: { key: { startsWith: "fb:" } } }).catch(() => []) : [];
    const byKey = new Map(flags.map((f) => [f.key, f.value]));
    return NextResponse.json({
      reports: reports.map((r) => {
        const meta = readMeta(byKey.get(flagKey(r.id)), r);
        return {
          id: r.id,
          message: splitLegacy(r.message).text,
          pageUrl: r.pageUrl,
          createdAt: r.createdAt,
          resolvedAt: r.resolvedAt,
          userId: r.user.id,
          name: r.user.name,
          email: r.user.email,
          from: `${r.user.name} (${r.user.email})`,
          ...meta,
        };
      }),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
