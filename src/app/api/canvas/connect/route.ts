import { NextRequest, NextResponse, after } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser, handleApiError } from "@/lib/api-helpers";
import { canvasConnectSchema } from "@/lib/validations";
import { normalizeCanvasBaseUrl, validateCanvasConnection } from "@/lib/canvas/client";
import { decryptSecret, encryptSecret } from "@/lib/crypto";
import { syncCanvasAssignmentsLight, syncCanvasForUser } from "@/lib/canvas/sync";

export const maxDuration = 60;

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser();
    const body = canvasConnectSchema.parse(await request.json());
    const baseUrl = normalizeCanvasBaseUrl(body.baseUrl);
    const self = await validateCanvasConnection(baseUrl, body.token);
    // Personal tokens have no refresh token, so lib/canvas/token.ts never
    // tries to refresh on this date; it's only used to warn ahead of time.
    const picked = body.expiresOn ? new Date(`${body.expiresOn}T12:00:00Z`) : null;
    const expiresAt = picked && picked.getTime() > Date.now() && picked.getTime() < Date.now() + 400 * 86_400_000 ? picked : null;

    // Reconnecting (a new Connect Docket click, or a renewed token): retire
    // the key it replaces so old ones don't pile up in the student's Canvas.
    const previous = await prisma.canvasConnection.findUnique({ where: { userId: user.id }, select: { baseUrl: true, encryptedToken: true, connectionSource: true } });

    await prisma.canvasConnection.upsert({
      where: { userId: user.id },
      create: {
        userId: user.id,
        baseUrl,
        encryptedToken: encryptSecret(body.token),
        encryptedRefreshToken: null,
        tokenExpiresAt: expiresAt,
        connectionSource: "token",
        canvasUserId: String(self.id),
        canvasName: self.name,
        ...(body.background ? { lastSyncStatus: "running" } : {}),
      },
      update: {
        baseUrl,
        encryptedToken: encryptSecret(body.token),
        encryptedRefreshToken: null,
        tokenExpiresAt: expiresAt,
        connectionSource: "token",
        canvasUserId: String(self.id),
        canvasName: self.name,
        lastSyncError: null,
        ...(body.background ? { lastSyncStatus: "running" } : {}),
      },
    });

    // Background: answer now (the extension's service worker can't wait on
    // a long request) and sync right after; classes land first, then work.
    const result = body.background ? null : await syncCanvasAssignmentsLight(user.id, { comments: false });
    after(async () => {
      if (body.background) await syncCanvasAssignmentsLight(user.id, { comments: false });
      await syncCanvasForUser(user.id);
    });
    if (previous?.connectionSource === "token" && previous.encryptedToken) {
      after(async () => {
        try {
          const old = decryptSecret(previous.encryptedToken!);
          if (old && old !== body.token) {
            await fetch(`${previous.baseUrl}/login/oauth2/token`, { method: "DELETE", headers: { Authorization: `Bearer ${old}` }, signal: AbortSignal.timeout(8000) });
          }
        } catch { /* best effort: an expired key is already gone */ }
      });
    }
    return NextResponse.json({ canvasName: self.name, sync: result, background: !!body.background });
  } catch (err) {
    return handleApiError(err);
  }
}
