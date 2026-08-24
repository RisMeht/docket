import { NextResponse } from "next/server";
import { requireUser, handleApiError, jsonError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";
import { encryptSecret, decryptSecret } from "@/lib/crypto";
import { refreshGoogleAccessToken, fetchUpcomingEvents } from "@/lib/google-calendar";

export async function GET() {
  try {
    const user = await requireUser();
    const connection = await prisma.googleCalendarConnection.findUnique({ where: { userId: user.id } });
    if (!connection) return jsonError("No Google Calendar connection", 400);

    let accessToken = decryptSecret(connection.encryptedAccessToken);

    // Refresh a bit before actual expiry to avoid a race against Google's clock.
    if (connection.accessTokenExpiresAt.getTime() - Date.now() < 60_000) {
      const refreshToken = decryptSecret(connection.encryptedRefreshToken);
      const refreshed = await refreshGoogleAccessToken(refreshToken);
      accessToken = refreshed.accessToken;
      await prisma.googleCalendarConnection.update({
        where: { userId: user.id },
        data: { encryptedAccessToken: encryptSecret(refreshed.accessToken), accessTokenExpiresAt: refreshed.expiresAt },
      });
    }

    const events = await fetchUpcomingEvents(accessToken, 7);
    return NextResponse.json({ events, googleEmail: connection.googleEmail });
  } catch (err) {
    return handleApiError(err);
  }
}
