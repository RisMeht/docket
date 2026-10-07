import { NextResponse, type NextRequest } from "next/server";
import { requireUser, handleApiError, jsonError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";
import { getFreshCanvasToken } from "@/lib/canvas/token";

/**
 * A Canvas file, without going to Canvas. Docket asks Canvas (with the
 * student's token) for a short-lived direct link to the file's storage and
 * sends the browser there, so the file downloads or previews straight
 * away and no file bytes pass through Docket's server (cheap, and no size
 * limit).
 *
 *   ?mode=info      JSON for the in-app viewer: name, type, size, viewUrl
 *   ?mode=view      redirect to an inline (previewable) link
 *   (default)       redirect to a download link
 *
 * Extension connections have no token: they fall back to the stored
 * Canvas download link, which works while the student is signed in to
 * Canvas in the same browser.
 */
type Meta = { display_name?: string; filename?: string; "content-type"?: string; size?: number; url?: string };

async function directLink(canvasUrl: string, token: string, inline: boolean): Promise<string | null> {
  const u = new URL(canvasUrl);
  if (inline) {
    u.searchParams.delete("download_frd");
    u.searchParams.set("inline", "1");
  } else {
    u.searchParams.set("download_frd", "1");
  }
  const res = await fetch(u, { headers: { Authorization: `Bearer ${token}` }, redirect: "manual", cache: "no-store" }).catch(() => null);
  const location = res && res.status >= 300 && res.status < 400 ? res.headers.get("location") : null;
  return location ? new URL(location, u).toString() : null;
}

export async function GET(request: NextRequest, ctx: { params: Promise<{ fileId: string }> }) {
  try {
    const user = await requireUser();
    const { fileId } = await ctx.params;
    if (!/^\d{1,20}$/.test(fileId)) return jsonError("Not a Canvas file", 404);
    const mode = request.nextUrl.searchParams.get("mode") ?? "download";
    const connection = await prisma.canvasConnection.findUnique({ where: { userId: user.id } });
    if (!connection) return jsonError("Canvas isn't connected", 400);
    const stored = await prisma.courseFile.findUnique({ where: { userId_canvasId: { userId: user.id, canvasId: fileId } }, select: { displayName: true, url: true, contentType: true, size: true } });
    const fallbackUrl = stored?.url || `${connection.baseUrl}/files/${fileId}/download?download_frd=1`;

    let meta: Meta | null = null;
    let token: string | null = null;
    if (connection.encryptedToken) {
      try {
        token = await getFreshCanvasToken(connection);
        const res = await fetch(`${connection.baseUrl}/api/v1/files/${fileId}`, { headers: { Authorization: `Bearer ${token}`, Accept: "application/json" }, cache: "no-store" });
        if (res.ok) meta = (await res.json()) as Meta;
      } catch {
        meta = null;
      }
    }
    const name = meta?.display_name ?? stored?.displayName ?? meta?.filename ?? "File";
    const contentType = meta?.["content-type"] ?? stored?.contentType ?? null;
    const size = meta?.size ?? stored?.size ?? null;
    const canvasUrl = meta?.url ?? null;

    if (mode === "info") {
      const viewUrl = token && canvasUrl ? await directLink(canvasUrl, token, true) : null;
      return NextResponse.json({ name, contentType, size, viewUrl, downloadUrl: `/api/files/${fileId}`, fallbackUrl: canvasUrl ?? fallbackUrl });
    }
    const target = (token && canvasUrl ? await directLink(canvasUrl, token, mode === "view") : null) ?? canvasUrl ?? fallbackUrl;
    return NextResponse.redirect(target, { status: 302, headers: { "Cache-Control": "private, no-store" } });
  } catch (err) {
    return handleApiError(err);
  }
}
