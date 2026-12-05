import { DOCKET_URL, api, ApiError } from "./api";
import type { Assignment } from "./types";

export type SubmitKind = "online_upload" | "online_text_entry" | "online_url";
export const SUBMIT_KINDS: SubmitKind[] = ["online_upload", "online_text_entry", "online_url"];

export function canTurnIn(types: string[]): boolean {
  return SUBMIT_KINDS.some((k) => types.includes(k));
}

export interface PickedFile {
  uri: string;
  name: string;
  size: number;
  mimeType: string;
}

/** Sends one file straight to the school's Canvas storage (Docket's server
 * only asks Canvas for the upload slot and confirms it, so file size isn't
 * capped by the server), the same three steps the website uses. */
export async function uploadToCanvas(assignmentId: string, file: PickedFile, onProgress: (sent: number) => void): Promise<number> {
  const call = <T,>(json: unknown) => api<T>(`/api/assignments/${assignmentId}/upload`, { method: "POST", json });
  const slot = await call<{ uploadUrl?: string; uploadParams?: Record<string, string | null> }>({
    action: "start",
    name: file.name,
    size: file.size,
    contentType: file.mimeType,
  });
  if (typeof slot.uploadUrl !== "string") throw new ApiError("Canvas didn't accept that file. Try again in a moment.", 502);

  const form = new FormData();
  for (const [k, v] of Object.entries(slot.uploadParams ?? {})) if (v != null) form.append(k, v);
  // React Native streams the file from disk when given { uri, name, type }.
  form.append("file", { uri: file.uri, name: file.name, type: file.mimeType } as unknown as Blob);

  const res = await new Promise<{ status: number; text: string; location: string | null; finalUrl: string }>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", slot.uploadUrl!);
    xhr.upload.onprogress = (e) => onProgress(e.loaded);
    xhr.onload = () => resolve({ status: xhr.status, text: xhr.responseText, location: xhr.getResponseHeader("Location"), finalUrl: xhr.responseURL });
    xhr.onerror = () => reject(new ApiError(`Couldn't upload ${file.name}. Check your connection.`, 0));
    xhr.send(form);
  });
  onProgress(file.size);

  let json: { id?: unknown; location?: unknown } | null = null;
  try {
    json = JSON.parse(res.text);
  } catch {}
  // iOS follows Canvas's redirect to its "upload finished" address, which
  // answers with the file itself.
  if (res.status < 400 && typeof json?.id === "number") return json.id;
  const location =
    (typeof json?.location === "string" ? json.location : null) ?? res.location ?? (res.finalUrl && res.finalUrl !== slot.uploadUrl ? res.finalUrl : null);
  if (location) return (await call<{ fileId: number }>({ action: "confirm", location })).fileId;
  throw new ApiError(`Canvas couldn't store ${file.name}. Try again in a moment.`, res.status);
}

export async function submit(
  assignmentId: string,
  kind: SubmitKind,
  payload: { fileIds?: number[]; body?: string; url?: string },
): Promise<Partial<Assignment> & { id: string }> {
  const form = new FormData();
  form.append("type", kind);
  for (const id of payload.fileIds ?? []) form.append("fileIds", String(id));
  if (payload.body != null) form.append("body", payload.body);
  if (payload.url != null) form.append("url", payload.url);
  let res: Response;
  try {
    res = await fetch(`${DOCKET_URL}/api/assignments/${assignmentId}/submit`, { method: "POST", body: form, credentials: "include" });
  } catch {
    throw new ApiError("You're offline. Your work wasn't turned in.", 0);
  }
  const data = (await res.json().catch(() => ({}))) as { assignment?: Partial<Assignment> & { id: string }; error?: string };
  if (!res.ok || !data.assignment) throw new ApiError(data.error ?? "Canvas didn't take the submission. Try again.", res.status);
  return data.assignment;
}

/** Puts a file in your own Canvas files so a message can carry it (the
 * website's composer does the same). Returns the Canvas file id. */
export async function uploadUserFile(file: PickedFile): Promise<string> {
  const form = new FormData();
  form.append("file", { uri: file.uri, name: file.name, type: file.mimeType } as unknown as Blob);
  const res = await api<{ fileId: number | string }>("/api/canvas/user-files", { method: "POST", body: form });
  return String(res.fileId);
}
