import { z } from "zod";
import { encryptSecret, decryptSecret } from "@/lib/crypto";
import { assertPublicUrl, assertPublicUrlShape } from "@/lib/net-guard";
import { RECORDING_CHUNK_BYTES, RECORDING_MAX_BYTES, recordingKind } from "@/lib/media-recording";
import { CanvasApiError, fetchCanvasMediaConfig, startCanvasMediaSession, registerCanvasMedia } from "@/lib/canvas/client";

const bindingSchema = z.object({ userId: z.string(), assignmentId: z.string(), connectionId: z.string() });
export type MediaUploadBinding = z.infer<typeof bindingSchema>;
const ticketSchema = bindingSchema.extend({
  version: z.literal(1), endpoint: z.string().url(), ks: z.string().min(1), uploadToken: z.string().min(1),
  size: z.number().int().positive().max(RECORDING_MAX_BYTES), name: z.string().min(1).max(255),
  kind: z.enum(["audio", "video"]), expiresAt: z.number(),
});
type Ticket = z.infer<typeof ticketSchema>;

function readTicket(value: string, binding: MediaUploadBinding): Ticket {
  try {
    const ticket = ticketSchema.parse(JSON.parse(decryptSecret(value)));
    if (ticket.expiresAt <= Date.now() || ticket.userId !== binding.userId || ticket.assignmentId !== binding.assignmentId || ticket.connectionId !== binding.connectionId) throw new Error();
    return ticket;
  } catch {
    throw new CanvasApiError("This recording upload expired. Try again; your recording is still here.", 422);
  }
}

/** Never send the Canvas token to the media host. Its short-lived media
 * session stays inside an authenticated encrypted ticket, never in a URL. */
async function mediaRequest(ticket: Pick<Ticket, "endpoint" | "ks"> & { name?: string }, service: string, action: string, fields: Record<string, string> = {}, chunk?: Blob): Promise<Record<string, unknown>> {
  await assertPublicUrl(ticket.endpoint);
  const form = new FormData();
  for (const [key, value] of Object.entries({ service, action, format: "1", ks: ticket.ks, ...fields })) form.set(key, value);
  if (chunk) form.set("fileData", chunk, ticket.name || "recording-part");
  let response: Response;
  try {
    response = await fetch(ticket.endpoint, { method: "POST", body: form, redirect: "error", cache: "no-store", signal: AbortSignal.timeout(45_000) });
  } catch {
    throw new CanvasApiError("Couldn't reach your school's recording service. Your recording is kept; try again.", 502);
  }
  const data = await response.json().catch(() => null);
  if (!response.ok || !data || typeof data !== "object" || data.objectType === "KalturaAPIException" || data.code) {
    throw new CanvasApiError("Your school's recording service couldn't finish that step. Your recording is kept; try again.", response.status >= 500 ? 502 : 422);
  }
  return data;
}

export async function beginMediaUpload(baseUrl: string, canvasToken: string, binding: MediaUploadBinding, file: { name: string; size: number; contentType: string }): Promise<string> {
  const kind = recordingKind(file.contentType);
  if (!kind || !Number.isInteger(file.size) || file.size <= 0 || file.size > RECORDING_MAX_BYTES) throw new CanvasApiError("Choose an audio or video recording under 500 MB.", 422);
  const config = await fetchCanvasMediaConfig(baseUrl, canvasToken);
  if (config.enabled === false || !config.domain) throw new CanvasApiError("Your school hasn't enabled recording uploads for connected apps. Save your recording below, then contact your school's tech team.", 422);
  const domain = /^https?:\/\//i.test(config.domain) ? config.domain : `https://${config.domain}`;
  const host = assertPublicUrlShape(domain);
  if (host.pathname !== "/" || host.search || host.hash) throw new CanvasApiError("Your school's recording address isn't configured correctly.", 422);
  const endpoint = new URL("/api_v3/index.php", host).href;
  await assertPublicUrl(endpoint);
  const { ks } = await startCanvasMediaSession(baseUrl, canvasToken);
  if (typeof ks !== "string" || !ks) throw new CanvasApiError("Your school couldn't start a recording upload. Your recording is kept; try again.");
  const upload = await mediaRequest({ endpoint, ks }, "uploadtoken", "add");
  if (typeof upload.id !== "string" || !upload.id) throw new CanvasApiError("Your school couldn't prepare this recording upload.");
  return encryptSecret(JSON.stringify({ ...binding, version: 1, endpoint, ks, uploadToken: upload.id, size: file.size, name: file.name.slice(0, 255), kind, expiresAt: Date.now() + 60 * 60 * 1000 } satisfies Ticket));
}

export async function uploadMediaChunk(value: string, binding: MediaUploadBinding, chunk: Blob, offset: number): Promise<void> {
  const ticket = readTicket(value, binding);
  if (!Number.isInteger(offset) || offset < 0 || offset % RECORDING_CHUNK_BYTES !== 0 || chunk.size <= 0 || chunk.size > RECORDING_CHUNK_BYTES || offset + chunk.size > ticket.size || (offset + chunk.size < ticket.size && chunk.size !== RECORDING_CHUNK_BYTES)) {
    throw new CanvasApiError("This recording part couldn't be read. Try the upload again.", 422);
  }
  const final = offset + chunk.size === ticket.size;
  try {
    await mediaRequest(ticket, "uploadtoken", "upload", { uploadTokenId: ticket.uploadToken, resume: offset > 0 ? "1" : "0", finalChunk: final ? "1" : "0", resumeAt: String(offset) }, chunk);
  } catch (error) {
    // The last acknowledgement may have been lost after the service stored
    // the bytes. Confirm them before asking the student to start over.
    if (final) {
      const stored = await mediaRequest(ticket, "uploadtoken", "get", { uploadTokenId: ticket.uploadToken }).catch(() => null);
      if (stored?.status === 2 && Number(stored.uploadedFileSize) === ticket.size) return;
    }
    throw error;
  }
}

export async function finishMediaUpload(value: string, binding: MediaUploadBinding, baseUrl: string, canvasToken: string, courseId: number) {
  const ticket = readTicket(value, binding);
  const stored = await mediaRequest(ticket, "uploadtoken", "get", { uploadTokenId: ticket.uploadToken });
  if (stored.status !== 2 || Number(stored.uploadedFileSize) !== ticket.size) throw new CanvasApiError("Your recording hasn't finished uploading. Keep it here and try again.", 422);
  const entry = await mediaRequest(ticket, "media", "addFromUploadedFile", { uploadTokenId: ticket.uploadToken, "mediaEntry:name": ticket.name, "mediaEntry:mediaType": ticket.kind === "audio" ? "5" : "1" });
  if (typeof entry.id !== "string" || !entry.id) throw new CanvasApiError("Your school couldn't prepare the recording for playback. Your recording is kept.");
  const mediaId = await registerCanvasMedia(baseUrl, canvasToken, courseId, entry.id, ticket.kind);
  return { submission_type: "media_recording" as const, media_comment_id: mediaId, media_comment_type: ticket.kind };
}
