import type { CanvasConnection } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { decryptSecret, encryptSecret } from "@/lib/crypto";
import { refreshCanvasToken, decodeCanvasRefreshCredential, encodeCanvasRefreshCredential } from "@/lib/canvas/oauth";

const REFRESH_MARGIN_MS = 5 * 60 * 1000; // refresh a bit before actual expiry, not exactly at it

/**
 * Returns a Canvas access token guaranteed usable right now. A manually
 * pasted personal access token (tokenExpiresAt/encryptedRefreshToken both
 * null) is decrypted as-is; Canvas may still expire it under school policy. An OAuth-issued token
 * (see src/lib/canvas/oauth.ts) expires in ~1h, so this checks that and
 * transparently mints + persists a new one first when it's close to
 * expiring — every one of the handful of places that call the Canvas API
 * goes through this instead of decrypting connection.encryptedToken
 * directly, so none of them need their own expiry handling.
 */
export async function getFreshCanvasToken(connection: CanvasConnection): Promise<string> {
  if (!connection.encryptedToken) {
    // An extension connection (see /extension) never has a token — it
    // reads Canvas via the student's own browser session instead, so it
    // can't make an authenticated write-back call like this either.
    throw new Error("This Canvas connection has no API token (it was set up through the browser extension), so write-back to Canvas isn't available for it.");
  }
  if (!connection.encryptedRefreshToken || !connection.tokenExpiresAt) {
    return decryptSecret(connection.encryptedToken);
  }
  if (connection.tokenExpiresAt.getTime() - REFRESH_MARGIN_MS > Date.now()) {
    return decryptSecret(connection.encryptedToken);
  }

  const credential = decodeCanvasRefreshCredential(decryptSecret(connection.encryptedRefreshToken));
  const refreshed = await refreshCanvasToken(connection.baseUrl, credential.token, credential.redirectUri);
  await prisma.canvasConnection.update({
    where: { userId: connection.userId },
    data: {
      encryptedToken: encryptSecret(refreshed.accessToken),
      encryptedRefreshToken: refreshed.refreshToken ? encryptSecret(encodeCanvasRefreshCredential(refreshed.refreshToken, credential.redirectUri)) : connection.encryptedRefreshToken,
      tokenExpiresAt: refreshed.expiresAt,
    },
  });
  return refreshed.accessToken;
}
