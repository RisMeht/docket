import { NextResponse, type NextRequest } from "next/server";
import { requireUser, handleApiError, jsonError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";
import { getFreshCanvasToken } from "@/lib/canvas/token";

/**
 * A Canvas file, without going to Canvas. Downloads redirect to a
 * short-lived direct link to the file's storage (no bytes through Docket).
 * Previews stream through Docket (?mode=raw) because Canvas's links always
 * say "download", which made the viewer download files instead of showing
 * them.
 *
 *   ?mode=info      JSON for the in-app viewer: name, type, size, rawUrl, viewUrl
 *   ?mode=raw       the file itself, served inline from Docket so the viewer
 *                   can show it (Canvas's own links always force a download)
 *   ?mode=view      redirect to Canvas's direct link (for the Office viewer)
 *   (default)       redirect to a download link
 *
 * Extension connections have no token: they fall back to the stored
 * Canvas download link, which works while the student is signed in to
 * Canvas in the same browser.
 */
/** Types the browser can show safely (no HTML or SVG: those could run script). */
const INLINE = /^(application\/pdf|image\/(png|jpe?g|gif|webp|avif|bmp)|video\/(mp4|webm|ogg|quicktime)|audio\/(mpeg|mp3|mp4|wav|ogg|webm|x-m4a|aac)|text\/(plain|csv|markdown))$/;
const OFFICE = /(msword|officedocument|ms-excel|ms-powerpoint|opendocument)/;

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
      const office = !!contentType && OFFICE.test(contentType);
      // Office files are shown by Microsoft's viewer, which needs a link it
      // can fetch itself; everything else streams through Docket.
      const viewUrl = office && token && canvasUrl ? await directLink(canvasUrl, token, true) : null;
      const rawUrl = token && canvasUrl && contentType && INLINE.test(contentType) ? `/api/files/${fileId}?mode=raw` : null;
      return NextResponse.json({ name, contentType, size, rawUrl, viewUrl, downloadUrl: `/api/files/${fileId}`, fallbackUrl: canvasUrl ?? fallbackUrl });
    }
    if (mode === "raw") {
      if (!token || !canvasUrl) return jsonError("Preview isn't available for this file", 404);
      const upstream = await fetch(canvasUrl, { headers: { Authorization: `Bearer ${token}` }, redirect: "follow", cache: "no-store" }).catch(() => null);
      if (!upstream?.ok || !upstream.body) return jsonError("Couldn't load this file from Canvas", 502);
      const type = (contentType ?? upstream.headers.get("content-type") ?? "application/octet-stream").split(";")[0].trim();
      const safe = INLINE.test(type);
      const headers = new Headers({
        "Content-Type": safe ? type : "application/octet-stream",
        "Content-Disposition": `${safe ? "inline" : "attachment"}; filename*=UTF-8''${encodeURIComponent(name)}`,
        "Cache-Control": "private, max-age=600",
        "X-Content-Type-Options": "nosniff",
      });
      // Teachers' files are untrusted: text can never run script on Docket.
      // (Not on PDFs: Chrome won't show a PDF in a sandboxed frame.)
      if (type.startsWith("text/")) headers.set("Content-Security-Policy", "sandbox; default-src 'none'");
      const len = upstream.headers.get("content-length");
      if (len) headers.set("Content-Length", len);
      return new Response(upstream.body, { status: 200, headers });
    }
    const target = (token && canvasUrl ? await directLink(canvasUrl, token, mode === "view") : null) ?? canvasUrl ?? fallbackUrl;
    return NextResponse.redirect(target, { status: 302, headers: { "Cache-Control": "private, no-store" } });
  } catch (err) {
    return handleApiError(err);
  }
}
