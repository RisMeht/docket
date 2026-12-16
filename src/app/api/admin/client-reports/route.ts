import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin";
import { handleApiError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";
import { clientReportShot, deleteClientReport, listClientReports } from "@/lib/client-reports-server";

/** Admin > Reports: crashes, errors, cut-off scans and glitch reports. */
export async function GET(request: NextRequest) {
  try {
    await requireAdmin();
    const shot = request.nextUrl.searchParams.get("shot");
    if (shot) return NextResponse.json({ screenshot: await clientReportShot(shot) });
    const rows = await listClientReports(400);
    const ids = [...new Set(rows.map((r) => r.userId).filter((x): x is string => !!x))];
    const users = ids.length ? await prisma.user.findMany({ where: { id: { in: ids } }, select: { id: true, name: true, email: true } }) : [];
    const who = new Map(users.map((u) => [u.id, u]));
    return NextResponse.json({
      reports: rows.map((r) => {
        let device: Record<string, unknown> | null = null;
        try { device = r.device ? JSON.parse(r.device) : null; } catch { device = null; }
        const u = r.userId ? who.get(r.userId) : null;
        return { ...r, device, user: u ? { id: u.id, name: u.name, email: u.email } : null };
      }),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(request: NextRequest) {
  try {
    await requireAdmin();
    const id = request.nextUrl.searchParams.get("id");
    if (id) await deleteClientReport(id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
