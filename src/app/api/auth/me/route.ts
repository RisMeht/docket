import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { isAdminEmail } from "@/lib/admin";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ user: null });

  const connection = await prisma.canvasConnection.findUnique({
    where: { userId: user.id },
    select: {
      baseUrl: true,
      canvasName: true,
      lastSyncedAt: true,
      lastSyncStatus: true,
      lastSyncError: true,
      createdAt: true,
      connectionSource: true,
    },
  });

  const googleCalendarConnection = await prisma.googleCalendarConnection.findUnique({
    where: { userId: user.id },
    select: { googleEmail: true, createdAt: true },
  });

  return NextResponse.json({
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      timezone: user.timezone,
      isAdmin: isAdminEmail(user.email),
      emailVerified: user.emailVerified,
      emailNotificationsEnabled: user.emailNotificationsEnabled,
      weeklySummaryEnabled: user.weeklySummaryEnabled,
      notificationEmail: user.notificationEmail,
      workspaceLabel: user.workspaceLabel,
      workspaceEmoji: user.workspaceEmoji,
      inWorkspaceGroup: Boolean(user.workspaceGroupId),
    },
    canvasConnection: connection,
    googleCalendarConnection,
  });
}
