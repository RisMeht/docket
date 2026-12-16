import { encodeCanvasRefreshCredential } from "@/lib/canvas/oauth";
import { randomBytes } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { encryptSecret } from "@/lib/crypto";
import { setSessionCookie, type AuthMethod } from "@/lib/auth";
import { after } from "next/server";
import { beginCanvasImport, finishCanvasImport, runCanvasImport } from "@/lib/canvas/import";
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
  oauthRedirectUri?: string;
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
): Promise<{ userId: string; isNew: boolean; canvasName: string; sync: { status: "success"; assignmentsFound: number } }> {
  const { baseUrl, canvasUserId, canvasName, accessToken, refreshToken, expiresAt, timezone, oauthRedirectUri } = tokens;

  const existingConnection = await prisma.canvasConnection.findFirst({ where: { baseUrl, canvasUserId } });

  const connectionData = {
    encryptedToken: encryptSecret(accessToken),
    encryptedRefreshToken: refreshToken ? encryptSecret(encodeCanvasRefreshCredential(refreshToken, oauthRedirectUri)) : null,
    tokenExpiresAt: expiresAt ?? null,
    canvasName,
    connectionSource: refreshToken ? "oauth" : "token",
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
  // Classes come in a few at a time after the answer (lib/canvas/import.ts):
  // a big schedule in one request ran past the function time limit.
  await startImport(userId);
  return { userId, isNew, canvasName, sync: { status: "success", assignmentsFound: 0 } };
}

/** Link Canvas to the account already signed in, without switching accounts. */
export async function linkCanvasAccount(userId: string, tokens: CanvasAccountTokens) {
  const existing = await prisma.canvasConnection.findFirst({ where: { baseUrl: tokens.baseUrl, canvasUserId: tokens.canvasUserId, userId: { not: userId } }, select: { userId: true } });
  if (existing) throw Object.assign(new Error("This Canvas account is already linked to another Docket account."), { code: "CANVAS_ALREADY_LINKED" });
  const data = {
    baseUrl: tokens.baseUrl, canvasUserId: tokens.canvasUserId, canvasName: tokens.canvasName,
    encryptedToken: encryptSecret(tokens.accessToken),
    encryptedRefreshToken: tokens.refreshToken ? encryptSecret(encodeCanvasRefreshCredential(tokens.refreshToken, tokens.oauthRedirectUri)) : null,
    tokenExpiresAt: tokens.expiresAt ?? null, connectionSource: "oauth", lastSyncError: null,
  };
  await prisma.canvasConnection.upsert({ where: { userId }, create: { userId, ...data }, update: data });
  await startImport(userId);
  return { status: "success" as const, assignmentsFound: 0 };
}

/** Starts the first import and runs it here for as long as the request may. */
async function startImport(userId: string) {
  await beginCanvasImport(userId);
  after(async () => {
    const r = await runCanvasImport(userId, { budgetMs: 35_000 });
    if (r.finished) await finishCanvasImport(userId);
  });
}
