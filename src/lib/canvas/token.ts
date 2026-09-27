import type { CanvasConnection } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { decryptSecret, encryptSecret } from "@/lib/crypto";
import { refreshCanvasToken } from "@/lib/canvas/oauth";

const REFRESH_MARGIN_MS = 5 * 60 * 1000; // refresh a bit before actual expiry, not exactly at it

/**
 * Returns a Canvas access token guaranteed usable right now. A manually
 * pasted personal access token (tokenExpiresAt/encryptedRefreshToken both
 * null) never expires and is just decrypted as-is. An OAuth-issued token
 * (see src/lib/canvas/oauth.ts) expires in ~1h, so this checks that and
 * transparently mints + persists a new one first when it's close to
 * expiring — every one of the handful of places that call the Canvas API
 * goes through this instead of decrypting connection.encryptedToken
 * directly, so none of them need their own expiry handling.
 */
export async function getFreshCanvasToken(connection: CanvasConnection): Promise<string> {
  if (!connection.encryptedRefreshToken || !connection.tokenExpiresAt) {
    return decryptSecret(connection.encryptedToken);
  }
  if (connection.tokenExpiresAt.getTime() - REFRESH_MARGIN_MS > Date.now()) {
    return decryptSecret(connection.encryptedToken);
  }

  const refreshed = await refreshCanvasToken(connection.baseUrl, decryptSecret(connection.encryptedRefreshToken));
  await prisma.canvasConnection.update({
    where: { userId: connection.userId },
    data: {
      encryptedToken: encryptSecret(refreshed.accessToken),
      encryptedRefreshToken: refreshed.refreshToken ? encryptSecret(refreshed.refreshToken) : connection.encryptedRefreshToken,
      tokenExpiresAt: refreshed.expiresAt,
    },
  });
  return refreshed.accessToken;
}
