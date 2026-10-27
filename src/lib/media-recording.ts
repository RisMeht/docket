/** Shared validation only. No device access, secrets or network calls. */
export const RECORDING_CHUNK_BYTES = 3 * 1024 * 1024;
export const RECORDING_MAX_BYTES = 500 * 1024 * 1024;
export type RecordingKind = "audio" | "video";

export function recordingKind(contentType: string): RecordingKind | null {
  if (/^audio\/[a-z0-9.+-]+(?:;.*)?$/i.test(contentType)) return "audio";
  if (/^video\/[a-z0-9.+-]+(?:;.*)?$/i.test(contentType)) return "video";
  return null;
}

export function recordingMime(name: string, type: string): string | null {
  if (recordingKind(type)) return type;
  const extension = name.split(".").pop()?.toLowerCase();
  return ({ mp3: "audio/mpeg", m4a: "audio/mp4", wav: "audio/wav", ogg: "audio/ogg", mp4: "video/mp4", mov: "video/quicktime", webm: "video/webm" } as Record<string, string>)[extension ?? ""] ?? null;
}
