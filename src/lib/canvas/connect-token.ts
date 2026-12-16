import { after } from "next/server";
import { prisma } from "@/lib/prisma";
import { normalizeCanvasBaseUrl, validateCanvasConnection } from "@/lib/canvas/client";
import { decryptSecret, encryptSecret } from "@/lib/crypto";
import { beginCanvasImport, finishCanvasImport, runCanvasImport } from "@/lib/canvas/import";

/**
 * Saves a Canvas personal access key for a student: checked with Canvas,
 * encrypted, then synced. The one path every key takes, whether the
 * extension, the "Connect Docket" bookmark or a pasted key made it, so they
 * all get the same handling (including 3.8.1's "keep the key when the
 * extension syncs").
 */
export async function connectCanvasToken(userId: string, body: { baseUrl: string; token: string; expiresOn?: string | null; background?: boolean }) {
  const user = { id: userId };
  const t = Date.now();
  const self = await validateCanvasConnection(normalizeCanvasBaseUrl(body.baseUrl), body.token);
  // A school's own address may forward to its instructure.com one.
  const baseUrl = self.baseUrl;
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
      lastSyncStatus: "running",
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
      lastSyncStatus: "running",
    },
  });

  // Answer now: the key is checked and saved, so the student sees
  // "Connected" in a second or two. Classes come in afterwards a few at a
  // time (lib/canvas/import.ts), driven by the open Docket tab and, right
  // here, by the server for as long as this request may run.
  await beginCanvasImport(user.id);
  console.log(`[connect] key_saved ${JSON.stringify({ user: user.id, host: new URL(baseUrl).host, forwarded: baseUrl !== normalizeCanvasBaseUrl(body.baseUrl), ms: Date.now() - t })}`);
  after(async () => {
    const r = await runCanvasImport(user.id, { budgetMs: 35_000 });
    if (r.finished) await finishCanvasImport(user.id);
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
  return { canvasName: self.name, sync: null, background: true, baseUrl };
}
