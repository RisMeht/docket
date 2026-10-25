import { NextRequest, NextResponse, after } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser, handleApiError } from "@/lib/api-helpers";
import { canvasConnectSchema } from "@/lib/validations";
import { normalizeCanvasBaseUrl, validateCanvasConnection } from "@/lib/canvas/client";
import { encryptSecret } from "@/lib/crypto";
import { syncCanvasAssignmentsLight, syncCanvasForUser } from "@/lib/canvas/sync";

export const maxDuration = 60;

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser();
    const body = canvasConnectSchema.parse(await request.json());
    const baseUrl = normalizeCanvasBaseUrl(body.baseUrl);
    const self = await validateCanvasConnection(baseUrl, body.token);

    await prisma.canvasConnection.upsert({
      where: { userId: user.id },
      create: {
        userId: user.id,
        baseUrl,
        encryptedToken: encryptSecret(body.token),
        encryptedRefreshToken: null,
        tokenExpiresAt: null,
        connectionSource: "token",
        canvasUserId: String(self.id),
        canvasName: self.name,
      },
      update: {
        baseUrl,
        encryptedToken: encryptSecret(body.token),
        encryptedRefreshToken: null,
        tokenExpiresAt: null,
        connectionSource: "token",
        canvasUserId: String(self.id),
        canvasName: self.name,
        lastSyncError: null,
      },
    });

    const result = await syncCanvasAssignmentsLight(user.id, { comments: false });
    after(() => syncCanvasForUser(user.id));
    return NextResponse.json({ canvasName: self.name, sync: result });
  } catch (err) {
    return handleApiError(err);
  }
}
