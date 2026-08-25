import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin";
import { handleApiError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    await requireAdmin();
    const current = await prisma.siteAnnouncement.findFirst({ where: { active: true }, orderBy: [{ createdAt: "desc" }] });
    return NextResponse.json({ announcement: current });
  } catch (err) {
    return handleApiError(err);
  }
}

const createSchema = z.object({
  title: z.string().trim().min(1).max(200),
  body: z.string().trim().min(1).max(2000),
});

/** Creates a new active announcement and deactivates any prior one — only
 * one popup is "live" at a time. Every user sees it the next time they load
 * the app, tracked via User.lastSeenAnnouncementId. */
export async function POST(request: NextRequest) {
  try {
    await requireAdmin();
    const body = createSchema.parse(await request.json());
    await prisma.siteAnnouncement.updateMany({ where: { active: true }, data: { active: false } });
    const announcement = await prisma.siteAnnouncement.create({ data: { title: body.title, body: body.body } });
    return NextResponse.json({ announcement }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE() {
  try {
    await requireAdmin();
    await prisma.siteAnnouncement.updateMany({ where: { active: true }, data: { active: false } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
