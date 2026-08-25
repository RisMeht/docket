import { NextRequest, NextResponse } from "next/server";
import { requireUser, handleApiError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";

/** The active announcement, but only if this user hasn't already dismissed
 * it (compared against User.lastSeenAnnouncementId) — so it shows once. */
export async function GET() {
  try {
    const user = await requireUser();
    const current = await prisma.siteAnnouncement.findFirst({ where: { active: true }, orderBy: [{ createdAt: "desc" }] });
    if (!current || current.id === user.lastSeenAnnouncementId) return NextResponse.json({ announcement: null });
    return NextResponse.json({ announcement: current });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser();
    const body = await request.json();
    const announcementId = typeof body?.announcementId === "string" ? body.announcementId : null;
    if (!announcementId) return NextResponse.json({ error: "announcementId is required" }, { status: 422 });
    await prisma.user.update({ where: { id: user.id }, data: { lastSeenAnnouncementId: announcementId } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
