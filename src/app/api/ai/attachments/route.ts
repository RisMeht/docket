import { NextRequest, NextResponse } from "next/server";
import { requireUser, handleApiError, jsonError } from "@/lib/api-helpers";
import { hit } from "@/lib/rate-limit";
import { detectKind, extractText, ExtractError } from "@/lib/material/extract";
import { checkUpload } from "@/lib/material/uploads";
import { MAX_UPLOAD_BODY_BYTES } from "@/lib/material/limits";

export const maxDuration = 30;

/**
 * Reads a file a student attached in Ask Docket and returns its text. The
 * bytes live only for this request: nothing is written anywhere, and
 * neither the file nor its text is logged. The browser keeps the text for
 * that conversation. Pictures never come here (the browser shrinks them
 * and sends them with the question).
 */
export async function POST(request: NextRequest) {
  try {
    const user = await requireUser();
    const limit = await hit(`attach:${user.id}`, 60, 3600);
    if (!limit.ok) return jsonError("That's a lot of files for one hour. Try again a bit later.", 429);
    const declared = Number(request.headers.get("content-length") ?? 0);
    if (declared > MAX_UPLOAD_BODY_BYTES + 64 * 1024) return jsonError("That file is too big to read here.", 413);

    const form = await request.formData().catch(() => null);
    const file = form?.get("file");
    if (!file || typeof file === "string") return jsonError("No file", 400);
    if (file.size > MAX_UPLOAD_BODY_BYTES) return jsonError("That file is too big to read here.", 413);
    const name = (form?.get("name")?.toString() || file.name || "File").slice(0, 120);
    const check = checkUpload({ name, size: file.size, type: file.type }, { count: 0, images: 0 });
    if (!check.ok) return jsonError(check.error, 415);
    if (check.kind === "image") return jsonError("Pictures are sent with the question, not here.", 415);

    const bytes = new Uint8Array(await file.arrayBuffer());
    // The bytes decide, not the name: a renamed file is read as what it is.
    const kind = detectKind(bytes, file.type, name);
    if (!["pdf", "docx", "pptx", "text"].includes(kind)) return jsonError(`${name}: Docket couldn't read this kind of file.`, 415);
    try {
      const out = await extractText(kind, bytes);
      return NextResponse.json({ name, kind: "text", text: out.text, truncated: out.truncated });
    } catch (err) {
      const reason = err instanceof ExtractError ? err.reason : "corrupt";
      const message =
        reason === "empty" ? (kind === "pdf" ? `${name} has no text Docket can read (it may be a scan). Try a photo of the page instead.` : `${name} has no text in it.`)
        : reason === "locked" ? `${name} is password-protected.`
        : reason === "too_big" ? `${name} is too big to read.`
        : `Docket couldn't read ${name}.`;
      return jsonError(message, 422);
    }
  } catch (err) {
    return handleApiError(err);
  }
}
