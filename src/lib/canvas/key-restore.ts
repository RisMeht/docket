import { prisma } from "@/lib/prisma";
import { decryptSecret } from "@/lib/crypto";
import { CanvasApiError, validateCanvasConnection } from "@/lib/canvas/client";

/** Whether Canvas still takes a saved key: "ok", "dead" (Canvas said 401:
 * revoked or expired) or "unknown" (couldn't tell; try again later). */
export async function keyStillWorks(baseUrl: string, encrypted: string): Promise<"ok" | "dead" | "unknown"> {
  try {
    await validateCanvasConnection(baseUrl, decryptSecret(encrypted));
    return "ok";
  } catch (err) {
    return err instanceof CanvasApiError && err.status === 401 ? "dead" : "unknown";
  }
}

/**
 * An extension connection that still holds a Canvas key (left behind when
 * extension pushes used to overwrite one-click key connections): checks the
 * key once and, if Canvas takes it, makes it a key connection again. A key
 * Canvas refuses is dropped so it isn't checked again. True when restored.
 */
export async function restoreKeyConnection(userId: string, baseUrl: string, encryptedToken: string): Promise<boolean> {
  const works = await keyStillWorks(baseUrl, encryptedToken);
  if (works === "ok") {
    await prisma.canvasConnection.update({ where: { userId }, data: { connectionSource: "token" } });
    return true;
  }
  if (works === "dead") await prisma.canvasConnection.update({ where: { userId }, data: { encryptedToken: null } });
  return false;
}
