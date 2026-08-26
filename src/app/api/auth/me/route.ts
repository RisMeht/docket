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
    },
  });

  const googleCalendarConnection = await prisma.googleCalendarConnection.findUnique({
    where: { userId: user.id },
    select: { googleEmail: true, createdAt: true },
  });

  const outlookCalendarConnection = await prisma.outlookCalendarConnection.findUnique({
    where: { userId: user.id },
    select: { createdAt: true, lastSyncedAt: true, lastSyncError: true },
  });

  return NextResponse.json({
    user: { id: user.id, name: user.name, email: user.email, timezone: user.timezone, isAdmin: isAdminEmail(user.email) },
    canvasConnection: connection,
    googleCalendarConnection,
    outlookCalendarConnection,
  });
}
