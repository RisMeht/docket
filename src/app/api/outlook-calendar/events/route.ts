import { NextResponse } from "next/server";
import { requireUser, handleApiError, jsonError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";
import { decryptSecret } from "@/lib/crypto";
import { fetchIcsEvents } from "@/lib/outlook-calendar";

export async function GET() {
  try {
    const user = await requireUser();
    const connection = await prisma.outlookCalendarConnection.findUnique({ where: { userId: user.id } });
    if (!connection) return jsonError("No Outlook Calendar connection", 400);

    try {
      const icsUrl = decryptSecret(connection.icsUrl);
      const events = await fetchIcsEvents(icsUrl, 14);
      await prisma.outlookCalendarConnection.update({
        where: { userId: user.id },
        data: { lastSyncedAt: new Date(), lastSyncError: null },
      });
      return NextResponse.json({ events });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Couldn't read that calendar feed";
      await prisma.outlookCalendarConnection.update({ where: { userId: user.id }, data: { lastSyncError: message } });
      return jsonError(message, 502);
    }
  } catch (err) {
    return handleApiError(err);
  }
}
