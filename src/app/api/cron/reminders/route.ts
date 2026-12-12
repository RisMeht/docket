import { NextRequest, NextResponse } from "next/server";
import { siteUrl } from "@/lib/site-url";
import { DateTime } from "luxon";
import { prisma } from "@/lib/prisma";
import { isEmailConfigured } from "@/lib/email";
import { RECIPIENT_SELECT, sendTemplateToUsers } from "@/lib/email-campaigns";
import { sendEmail } from "@/lib/email";
import { syncLeagueMembers } from "@/lib/rewards/league";
import { familyDigest, familyFromJson, familySnapshot } from "@/lib/family";
import { unsubscribeUrl } from "@/lib/email";
import { CONNECT_REMINDER_FLAG, connectReminderEmail, reminderDue, remindersOn, withReminderSent } from "@/lib/connect-reminders";

export const maxDuration = 300;

/**
 * Vercel Cron (vercel.json), once daily after the sync cron.
 *  - Daily "day ahead" digest to everyone who has it on and has anything
 *    due in the next week or missing (quiet days send nothing).
 *  - On Sundays (in each user's own timezone), the weekly summary instead.
 * last*SentAt fields make a duplicate cron run a no-op.
 */
export async function GET(request: NextRequest) {
  if (!process.env.CRON_SECRET || request.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  // Everyone eligible is on this week's league board, whether or not they opened Docket.
  await syncLeagueMembers({ force: true }).catch(() => 0);
  if (!isEmailConfigured()) return NextResponse.json({ skipped: "email not configured" });

  const appUrl = siteUrl();
  const now = new Date();
  const twentyHoursAgo = new Date(now.getTime() - 20 * 3600_000);
  const fiveDaysAgo = new Date(now.getTime() - 5 * 86400_000);

  const users = await prisma.user.findMany({
    where: { isActive: true, OR: [{ emailNotificationsEnabled: true }, { weeklySummaryEnabled: true }] },
    select: { ...RECIPIENT_SELECT, emailNotificationsEnabled: true, weeklySummaryEnabled: true, lastDueReminderSentAt: true, lastWeeklySummaryAt: true, lastActiveAt: true },
  });

  const isSunday = (tz: string) => DateTime.now().setZone(tz).weekday === 7;
  // Deliverability (Nov 11): school Gmail started filing Docket into spam
  // because lots of students got a daily email they never opened. Only mail
  // people who actually use Docket: daily for the last 14 days, weekly 30.
  const activeWithin = (u: { lastActiveAt: Date | null }, days: number) => !!u.lastActiveAt && u.lastActiveAt.getTime() > Date.now() - days * 86400_000;
  const weeklyUsers = users.filter(
    (u) => u.weeklySummaryEnabled && activeWithin(u, 30) && isSunday(u.timezone) && (!u.lastWeeklySummaryAt || u.lastWeeklySummaryAt < fiveDaysAgo)
  );
  const weeklyIds = new Set(weeklyUsers.map((u) => u.id));
  const dailyUsers = users.filter(
    (u) =>
      u.emailNotificationsEnabled &&
      activeWithin(u, 14) &&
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

  // Family digests: a parent's weekly email, on the student's Sunday.
  let familySent = 0;
  const withFamily = await prisma.user.findMany({ where: { isActive: true, workspaceEmoji: { contains: '"family"' } }, select: { id: true, timezone: true, workspaceEmoji: true } });
  for (const u of withFamily) {
    const f = familyFromJson(u.workspaceEmoji);
    if (!f || !f.digest || !f.emails.length || !isSunday(u.timezone)) continue;
    if (f.lastSent && new Date(f.lastSent) > fiveDaysAgo) continue;
    const snap = await familySnapshot(u.id);
    if (!snap) continue;
    const { subject, html } = familyDigest(snap, `${appUrl}/family/${u.id}.${f.key}`, appUrl);
    for (const to of f.emails) await sendEmail({ to, subject, html, userId: `extra:${u.id}` });
    familySent++;
    const fresh = await prisma.user.findUnique({ where: { id: u.id }, select: { workspaceEmoji: true } });
    try {
      const raw = JSON.parse(fresh?.workspaceEmoji ?? "{}") as Record<string, unknown>;
      raw.family = { ...(raw.family as object), lastSent: now.toISOString() };
      await prisma.user.update({ where: { id: u.id }, data: { workspaceEmoji: JSON.stringify(raw) } });
    } catch {}
  }

  // Connect-Canvas reminders (day 1, day 3): OFF unless the switch says
  // everyone. Nothing here runs while it's off.
  let connectSent = 0;
  const flag = await prisma.siteFlag.findUnique({ where: { key: CONNECT_REMINDER_FLAG } }).catch(() => null);
  if (remindersOn(flag?.value)) {
    const fresh = await prisma.user.findMany({
      where: { isActive: true, createdAt: { gte: new Date(now.getTime() - 5 * 86400_000) }, canvasConnection: null },
      select: { id: true, name: true, email: true, notificationEmail: true, createdAt: true, isActive: true, emailNotificationsEnabled: true, workspaceEmoji: true },
    });
    for (const u of fresh) {
      const kind = reminderDue({ createdAt: u.createdAt, connected: false, isActive: u.isActive, emailOk: u.emailNotificationsEnabled, workspaceEmoji: u.workspaceEmoji }, now.getTime());
      if (!kind) continue;
      const { subject, html } = connectReminderEmail(kind, u.name?.split(" ")[0] ?? null, appUrl, unsubscribeUrl(u.id));
      // Marked first, so a retry or a second cron run never sends twice.
      await prisma.user.update({ where: { id: u.id }, data: { workspaceEmoji: withReminderSent(u.workspaceEmoji, kind, now.getTime()) } });
      await sendEmail({ to: u.notificationEmail ?? u.email, subject, html, userId: u.id });
      connectSent++;
    }
  }

  return NextResponse.json({
    connectReminders: { on: remindersOn(flag?.value), sent: connectSent },
    family: { sent: familySent },
    usersChecked: users.length,
    weekly: { sent: weekly.sent, skipped: weekly.skipped },
    daily: { sent: daily.sent, skipped: daily.skipped },
  });
}
