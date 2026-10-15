"use client";

/** Uploads one file to the student's own Canvas Files. Tries the browser to
 * Canvas storage path first (no size cap), then falls back to sending small
 * files through Docket when the browser can't reach Canvas storage. */
export async function uploadUserFile(
  file: File,
  where: { folderId?: string; folderPath?: string } = {},
  onProgress?: (loaded: number) => void
): Promise<number> {
  const call = async (body: Record<string, unknown>) => {
    const res = await fetch("/api/canvas/user-files", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error ?? "Canvas didn't accept that file. Try again in a moment.");
    return data;
  };
  try {
    const target = await call({ action: "start", name: file.name, size: file.size, contentType: file.type || "application/octet-stream", ...where });
    const form = new FormData();
    for (const [k, v] of Object.entries(target.uploadParams as Record<string, string | null>)) if (v != null) form.append(k, v);
    form.append("file", file, file.name);
    const res = await new Promise<{ status: number; text: string; location: string | null }>((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open("POST", target.uploadUrl);
      xhr.upload.onprogress = (e) => onProgress?.(e.loaded);
      xhr.onload = () => resolve({ status: xhr.status, text: xhr.responseText, location: xhr.getResponseHeader("Location") });
      xhr.onerror = () => reject(new Error("blocked"));
      xhr.send(form);
    });
    if (res.status === 0) throw new Error("blocked");
    if (res.status >= 400) throw new Error(`Canvas couldn't store ${file.name}. Try again in a moment.`);
    let json: { id?: unknown; location?: unknown } | null = null;
    try {
      json = JSON.parse(res.text);
    } catch {}
    const location = typeof json?.location === "string" ? json.location : res.location;
    if (location) return (await call({ action: "confirm", location })).fileId as number;
    if (typeof json?.id === "number") return json.id;
    throw new Error("blocked");
  } catch (err) {
    if (!(err instanceof Error) || err.message !== "blocked") throw err;
  }
  const form = new FormData();
  form.append("file", file, file.name);
  if (where.folderId) form.append("folderId", where.folderId);
  if (where.folderPath) form.append("folderPath", where.folderPath);
  const res = await fetch("/api/canvas/user-files", { method: "POST", body: form });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? "Couldn't upload that file.");
  onProgress?.(file.size);
  return data.fileId as number;
}
