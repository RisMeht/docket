import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireUser, handleApiError, jsonError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";
import { getFreshCanvasToken } from "@/lib/canvas/token";
import { assertCanvasWritable } from "@/lib/canvas/read-only";
import { confirmFileUpload, initiateUserFileUpload, uploadUserFile } from "@/lib/canvas/client";

/*
 * Uploads to the student's own Canvas Files (My Files, and Inbox
 * attachments). Two ways in, like the assignment upload:
 *   JSON {action: "start" | "confirm"}   the browser sends the bytes straight to Canvas's storage
 *   multipart (file, folderId?, folderPath?)   small files, sent through here
 */
const MAX_THROUGH = 4 * 1024 * 1024;
const jsonSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("start"),
    name: z.string().min(1).max(255),
    size: z.number().int().nonnegative(),
    contentType: z.string().max(255),
    folderId: z.string().regex(/^\d+$/).optional(),
    folderPath: z.string().max(200).optional(),
  }),
  z.object({ action: z.literal("confirm"), location: z.string().min(1).max(2048) }),
]);

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser();
    await assertCanvasWritable(user.id);
    const connection = await prisma.canvasConnection.findUnique({ where: { userId: user.id } });
    if (!connection?.encryptedToken) return jsonError("Uploading needs a Canvas token connection.", 409);
    const token = await getFreshCanvasToken(connection);

    if ((request.headers.get("content-type") ?? "").includes("multipart/form-data")) {
      const form = await request.formData();
      const file = form.get("file");
      if (!(file instanceof File)) return jsonError("Choose a file", 422);
      if (file.size > MAX_THROUGH) return jsonError("That file is too big to send this way. Try again on a faster connection.", 413);
      const folderId = String(form.get("folderId") ?? "");
      const folderPath = String(form.get("folderPath") ?? "");
      const fileId = await uploadUserFile(
        connection.baseUrl,
        token,
        { name: file.name, contentType: file.type || "application/octet-stream", bytes: Buffer.from(await file.arrayBuffer()) },
        { parentFolderId: /^\d+$/.test(folderId) ? folderId : undefined, parentFolderPath: folderPath.slice(0, 200) || undefined }
      );
      return NextResponse.json({ fileId });
    }

    const body = jsonSchema.parse(await request.json());
    if (body.action === "start") {
      const target = await initiateUserFileUpload(connection.baseUrl, token, { name: body.name, size: body.size, contentType: body.contentType || "application/octet-stream" }, { parentFolderId: body.folderId, parentFolderPath: body.folderPath });
      return NextResponse.json({ uploadUrl: target.upload_url, uploadParams: target.upload_params });
    }
    return NextResponse.json({ fileId: await confirmFileUpload(connection.baseUrl, token, body.location) });
  } catch (err) {
    return handleApiError(err);
  }
}
