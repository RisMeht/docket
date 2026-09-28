import { NextRequest, NextResponse } from "next/server";
import { siteUrl } from "@/lib/site-url";
import { DateTime } from "luxon";
import { prisma } from "@/lib/prisma";
import { isEmailConfigured } from "@/lib/email";
import { RECIPIENT_SELECT, sendTemplateToUsers } from "@/lib/email-campaigns";

export const maxDuration = 300;

/**
 * Vercel Cron (vercel.json), once daily after the sync cron.
 *  - Daily "day ahead" digest to everyone who has it on and has anything
 *    due in the next week or missing (quiet days send nothing).
 *  - On Sundays (in each user's own timezone), the weekly summary instead.
 * last*SentAt fields make a duplicate cron run a no-op.
 */
export async function GET(request: NextRequest) {
  if (request.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!isEmailConfigured()) return NextResponse.json({ skipped: "RESEND_API_KEY not configured" });

  const appUrl = siteUrl();
  const now = new Date();
  const twentyHoursAgo = new Date(now.getTime() - 20 * 3600_000);
  const fiveDaysAgo = new Date(now.getTime() - 5 * 86400_000);

  const users = await prisma.user.findMany({
    where: { isActive: true, OR: [{ emailNotificationsEnabled: true }, { weeklySummaryEnabled: true }] },
    select: { ...RECIPIENT_SELECT, emailNotificationsEnabled: true, weeklySummaryEnabled: true, lastDueReminderSentAt: true, lastWeeklySummaryAt: true },
  });

  const isSunday = (tz: string) => DateTime.now().setZone(tz).weekday === 7;
  const weeklyUsers = users.filter(
    (u) => u.weeklySummaryEnabled && isSunday(u.timezone) && (!u.lastWeeklySummaryAt || u.lastWeeklySummaryAt < fiveDaysAgo)
  );
  const weeklyIds = new Set(weeklyUsers.map((u) => u.id));
  const dailyUsers = users.filter(
    (u) =>
      u.emailNotificationsEnabled &&
      !weeklyIds.has(u.id) &&
      (!u.lastDueReminderSentAt || u.lastDueReminderSentAt < twentyHoursAgo)
  );

  const weekly = await sendTemplateToUsers("weekly", weeklyUsers, appUrl);
  const daily = await sendTemplateToUsers("day_ahead", dailyUsers, appUrl, {}, true);

  if (weekly.sentUserIds.length) {
    await prisma.user.updateMany({ where: { id: { in: weekly.sentUserIds } }, data: { lastWeeklySummaryAt: now, lastDueReminderSentAt: now } });
  }
  if (daily.sentUserIds.length) {
    await prisma.user.updateMany({ where: { id: { in: daily.sentUserIds } }, data: { lastDueReminderSentAt: now } });
  }

  return NextResponse.json({
    usersChecked: users.length,
    weekly: { sent: weekly.sent, skipped: weekly.skipped },
    daily: { sent: daily.sent, skipped: daily.skipped },
  });
}
