import { NextRequest, NextResponse } from "next/server";
import { assertCanvasWritable } from "@/lib/canvas/read-only";
import { requireUser, handleApiError, jsonError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";
import { getFreshCanvasToken } from "@/lib/canvas/token";
import { uploadSubmissionFile, createCanvasSubmission, type CanvasSubmissionPayload } from "@/lib/canvas/client";
import { finishMediaUpload } from "@/lib/canvas/media-upload";
import { driveFor, EXPORT_FORMATS } from "@/lib/google-docs";

export const maxDuration = 60;

/** Plain text -> minimal-but-safe HTML: Canvas stores/renders the
 * text-entry submission body as HTML, so raw user input must be escaped
 * first (this is going TO Canvas, not just displayed in Docket). */
function textToSafeHtml(text: string): string {
  const escaped = text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
  return escaped.split(/\r?\n/).map((line) => `<p>${line || "&nbsp;"}</p>`).join("");
}

export async function POST(request: NextRequest, ctx: RouteContext<"/api/assignments/[id]/submit">) {
  try {
    const user = await requireUser();
    await assertCanvasWritable(user.id);
    const { id } = await ctx.params;

    const assignment = await prisma.assignment.findUnique({ where: { id }, include: { course: true } });
    if (!assignment || assignment.userId !== user.id) return jsonError("Not found", 404);

    const connection = await prisma.canvasConnection.findUnique({ where: { userId: user.id } });
    if (!connection) return jsonError("No Canvas connection", 400);

    const allowedTypes = JSON.parse(assignment.submissionTypes) as string[];
    const form = await request.formData();
    const type = form.get("type");
    if (typeof type !== "string" || !allowedTypes.includes(type)) {
      return jsonError("This assignment doesn't accept that kind of submission", 422);
    }

    const token = await getFreshCanvasToken(connection);
    const baseUrl = connection.baseUrl;
    const courseCanvasId = Number(assignment.course.canvasId);
    const assignmentCanvasId = Number(assignment.canvasId);

    let payload: CanvasSubmissionPayload;
    const googleDocId = form.get("googleDocId");

    if (typeof googleDocId === "string" && googleDocId) {
      // A Google Doc Docket made for this assignment: turned in as a PDF or
      // Word copy when files are accepted, or as a link the teacher can open.
      const drive = await driveFor(user.id);
      const doc = await drive.getForAssignment(googleDocId, id);
      if (type === "online_upload") {
        const format = form.get("format") === "docx" ? "docx" : "pdf";
        const bytes = await drive.export(doc.id, format);
        const safeName = doc.name.replace(/[\\/:*?"<>|]+/g, " ").trim().slice(0, 120) || "Google Doc";
        const fileId = await uploadSubmissionFile(baseUrl, token, courseCanvasId, assignmentCanvasId, {
          name: `${safeName}.${EXPORT_FORMATS[format].ext}`,
          size: bytes.length,
          contentType: EXPORT_FORMATS[format].mime,
          bytes,
        });
        payload = { submission_type: "online_upload", file_ids: [fileId] };
      } else if (type === "online_url") {
        await drive.shareForGrading(doc.id);
        const link = new URL(doc.url);
        link.searchParams.delete("authuser");
        payload = { submission_type: "online_url", url: link.toString() };
      } else {
        return jsonError("This assignment doesn't take a Google Doc", 422);
      }
    } else if (type === "online_upload") {
      // Files the browser already uploaded straight to Canvas arrive as ids.
      const uploadedIds = form
        .getAll("fileIds")
        .map((v) => Number(v))
        .filter((n) => Number.isInteger(n) && n > 0);
      const files = form.getAll("files").filter((f): f is File => f instanceof File);
      if (files.length === 0 && uploadedIds.length === 0) return jsonError("Attach at least one file", 422);
      const fileIds: number[] = [...uploadedIds];
      for (const file of files) {
        const bytes = Buffer.from(await file.arrayBuffer());
        const fileId = await uploadSubmissionFile(baseUrl, token, courseCanvasId, assignmentCanvasId, {
          name: file.name || "upload",
          size: bytes.length,
          contentType: file.type || "application/octet-stream",
          bytes,
        });
        fileIds.push(fileId);
      }
      payload = { submission_type: "online_upload", file_ids: fileIds };
    } else if (type === "online_text_entry") {
      const text = form.get("body");
      if (typeof text !== "string" || text.trim().length === 0) return jsonError("Write something first", 422);
      payload = { submission_type: "online_text_entry", body: textToSafeHtml(text) };
    } else if (type === "online_url") {
      const url = form.get("url");
      if (typeof url !== "string" || !/^https?:\/\/.+/i.test(url.trim())) {
        return jsonError("Enter a valid URL starting with http:// or https://", 422);
      }
      payload = { submission_type: "online_url", url: url.trim() };
    } else if (type === "media_recording") {
      const ticket = form.get("mediaTicket");
      if (typeof ticket !== "string" || ticket.length > 8192) return jsonError("Add a recording first", 422);
      payload = await finishMediaUpload(ticket, { userId: user.id, assignmentId: id, connectionId: connection.id }, baseUrl, token, courseCanvasId);
    } else {
      return jsonError("Unsupported submission type", 422);
    }

    const result = await createCanvasSubmission(baseUrl, token, courseCanvasId, assignmentCanvasId, payload);

    // Reflect the new state locally right away instead of waiting on the
    // next periodic sync — same reasoning as the module-completion
    // write-back: a real Canvas action just happened, no reason to show
    // stale "needs submission" state for the next 30s.
    const updated = await prisma.assignment.update({
      where: { id },
      data: {
        submissionStatus: result.workflow_state === "graded" ? "graded" : "submitted",
        submittedAt: result.submitted_at ? new Date(result.submitted_at) : new Date(),
        missingFlag: false,
        // Turning it in means it's done — even if it had been un-checked
        // earlier (an explicit "not done" would otherwise override Canvas).
        completedOverride: true,
        completedAt: new Date(),
        priority: null,
        starred: false,
      },
    });

    return NextResponse.json({ assignment: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
