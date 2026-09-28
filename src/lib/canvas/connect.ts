import { randomBytes } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { encryptSecret } from "@/lib/crypto";
import { setSessionCookie, type AuthMethod } from "@/lib/auth";
import { after } from "next/server";
import { syncCanvasAssignmentsLight, syncCanvasForUser } from "@/lib/canvas/sync";
import { fetchCanvasProfileEmail } from "@/lib/canvas/client";
import { adoptCanvasEmail } from "@/lib/canvas/profile-email";

export interface CanvasAccountTokens {
  baseUrl: string;
  canvasUserId: string;
  canvasName: string;
  accessToken: string;
  refreshToken?: string | null;
  expiresAt?: Date | null;
  timezone: string;
}

/**
 * Shared by both ways of connecting a Canvas account — a manually pasted
 * personal access token, and the OAuth2 flow (see src/lib/canvas/oauth.ts)
 * — so "find an existing account for this (baseUrl, canvasUserId) or
 * create one, store the token, sign in, sync" only exists once. Signs the
 * session cookie itself since every caller needs that as its next step.
 */
export async function connectCanvasAccount(
  tokens: CanvasAccountTokens,
  method: Extract<AuthMethod, "canvas">
): Promise<{ userId: string; isNew: boolean; canvasName: string; sync: Awaited<ReturnType<typeof syncCanvasAssignmentsLight>> }> {
  const { baseUrl, canvasUserId, canvasName, accessToken, refreshToken, expiresAt, timezone } = tokens;

  const existingConnection = await prisma.canvasConnection.findFirst({ where: { baseUrl, canvasUserId } });

  const connectionData = {
    encryptedToken: encryptSecret(accessToken),
    encryptedRefreshToken: refreshToken ? encryptSecret(refreshToken) : null,
    tokenExpiresAt: expiresAt ?? null,
    canvasName,
    lastSyncError: null,
  };

  let userId: string;
  let isNew = false;

  if (existingConnection) {
    userId = existingConnection.userId;
    await prisma.canvasConnection.update({ where: { userId }, data: connectionData });
  } else {
    isNew = true;
    const unusablePasswordHash = `canvas-oauth:${randomBytes(32).toString("hex")}`;
    const placeholderEmail = `canvas-${canvasUserId}-${new URL(baseUrl).hostname}@docket.local`;
    const user = await prisma.user.create({
      data: { email: placeholderEmail, name: canvasName, passwordHash: unusablePasswordHash, timezone },
    });
    userId = user.id;
    await prisma.canvasConnection.create({ data: { userId, baseUrl, canvasUserId, ...connectionData } });
  }

  await setSessionCookie(userId, method);
  await adoptCanvasEmail(userId, await fetchCanvasProfileEmail(baseUrl, accessToken));
  // Courses + assignments are all the planner needs to show up, so only
  // those block the response; discussions, rosters, files, modules and
  // pages finish in the background.
  const sync = await syncCanvasAssignmentsLight(userId);
  after(() => syncCanvasForUser(userId));

  return { userId, isNew, canvasName, sync };
}
