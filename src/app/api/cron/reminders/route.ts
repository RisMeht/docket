import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { sendEmail, dueReminderHtml, isEmailConfigured } from "@/lib/email";
import { formatDueDate } from "@/lib/format";

export const maxDuration = 120;

/**
 * Triggered by Vercel Cron (see vercel.json), once daily — after the sync
 * cron, so this reads freshly-synced due dates. For each user who wants
 * notifications and has something due in the next 24h, sends one digest
 * email covering everything due soon (not one email per assignment).
 * lastDueReminderSentAt caps this at once per day per user even if the
 * cron were ever triggered twice.
 */
export async function GET(request: NextRequest) {
  const auth = request.headers.get("authorization");
  if (auth !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!isEmailConfigured()) {
    return NextResponse.json({ skipped: "RESEND_API_KEY not configured" });
  }

  const appUrl = process.env.APP_URL ?? request.nextUrl.origin;
  const now = new Date();
  const in24h = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  const oneDayAgo = new Date(now.getTime() - 20 * 60 * 60 * 1000);

  const users = await prisma.user.findMany({
    where: {
      isActive: true,
      emailNotificationsEnabled: true,
      OR: [{ lastDueReminderSentAt: null }, { lastDueReminderSentAt: { lt: oneDayAgo } }],
    },
    select: { id: true, name: true, email: true, timezone: true },
  });

  let sent = 0;
  for (const user of users) {
    const dueSoon = await prisma.assignment.findMany({
      where: {
        userId: user.id,
        deletedAt: null,
        excused: false,
        completedOverride: { not: true },
        dueAt: { gte: now, lte: in24h },
      },
      include: { course: true },
      orderBy: { dueAt: "asc" },
      take: 20,
    });
    if (dueSoon.length === 0) continue;

    const items = dueSoon.map((a) => ({
      name: a.name,
      courseName: a.course.courseCode ?? a.course.name,
      dueLabel: formatDueDate(a.dueAt?.toISOString() ?? null, user.timezone),
    }));

    await sendEmail({
      to: user.email,
      subject: `${dueSoon.length} assignment${dueSoon.length === 1 ? "" : "s"} due soon`,
      html: dueReminderHtml(user.name, items, appUrl),
    });
    await prisma.user.update({ where: { id: user.id }, data: { lastDueReminderSentAt: now } });
    sent++;
  }

  return NextResponse.json({ usersChecked: users.length, remindersSent: sent });
}
