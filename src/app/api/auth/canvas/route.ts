import { NextRequest, NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { setSessionCookie } from "@/lib/auth";
import { handleApiError } from "@/lib/api-helpers";
import { canvasConnectSchema } from "@/lib/validations";
import { normalizeCanvasBaseUrl, validateCanvasConnection } from "@/lib/canvas/client";
import { encryptSecret } from "@/lib/crypto";
import { syncCanvasForUser } from "@/lib/canvas/sync";
import { DETECTED_TIMEZONE } from "@/lib/format";

export const maxDuration = 60;

/**
 * "Continue with Canvas": since Canvas has no cross-institution OAuth for
 * third-party apps, this authenticates by validating a personal access
 * token against the school's Canvas instance instead — same trust anchor,
 * one step. Finds an existing account by (baseUrl, canvasUserId) or creates
 * a fresh one, then signs the user in either way.
 */
export async function POST(request: NextRequest) {
  try {
    const raw = await request.json();
    const body = canvasConnectSchema.parse(raw);
    const timezone: string = typeof raw?.timezone === "string" && raw.timezone.length > 0 ? raw.timezone : DETECTED_TIMEZONE;
    const baseUrl = normalizeCanvasBaseUrl(body.baseUrl);
    const self = await validateCanvasConnection(baseUrl, body.token);
    const canvasUserId = String(self.id);

    const existingConnection = await prisma.canvasConnection.findFirst({
      where: { baseUrl, canvasUserId },
      include: { user: true },
    });

    let userId: string;
    let isNew = false;

    if (existingConnection) {
      userId = existingConnection.userId;
      await prisma.canvasConnection.update({
        where: { userId },
        data: { encryptedToken: encryptSecret(body.token), canvasName: self.name, lastSyncError: null },
      });
    } else {
      isNew = true;
      const unusablePasswordHash = `canvas-oauth:${randomBytes(32).toString("hex")}`;
      const placeholderEmail = `canvas-${canvasUserId}-${new URL(baseUrl).hostname}@docket.local`;
      const user = await prisma.user.create({
        data: {
          email: placeholderEmail,
          name: self.name,
          passwordHash: unusablePasswordHash,
          timezone,
        },
      });
      userId = user.id;
      await prisma.canvasConnection.create({
        data: {
          userId,
          baseUrl,
          encryptedToken: encryptSecret(body.token),
          canvasUserId,
          canvasName: self.name,
        },
      });
    }

    await setSessionCookie(userId, "canvas");
    const sync = await syncCanvasForUser(userId);

    return NextResponse.json({ isNew, canvasName: self.name, sync });
  } catch (err) {
    return handleApiError(err);
  }
}
