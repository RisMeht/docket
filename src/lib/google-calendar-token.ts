import { prisma } from "@/lib/prisma";
import { encryptSecret, decryptSecret } from "@/lib/crypto";
import { refreshGoogleAccessToken } from "@/lib/google-calendar";

/** A valid Google access token for the user (refreshed a little before it
 * expires), or null if Google Calendar isn't connected. */
export async function getGoogleAccessToken(userId: string): Promise<string | null> {
  const connection = await prisma.googleCalendarConnection.findUnique({ where: { userId } });
  if (!connection) return null;
  if (connection.accessTokenExpiresAt.getTime() - Date.now() >= 60_000) return decryptSecret(connection.encryptedAccessToken);
  const refreshed = await refreshGoogleAccessToken(decryptSecret(connection.encryptedRefreshToken));
  await prisma.googleCalendarConnection.update({
    where: { userId },
    data: { encryptedAccessToken: encryptSecret(refreshed.accessToken), accessTokenExpiresAt: refreshed.expiresAt },
  });
  return refreshed.accessToken;
}
