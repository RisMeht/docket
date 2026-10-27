"use client";

import { RECORDING_CHUNK_BYTES } from "@/lib/media-recording";

async function responseData(response: Response) {
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error ?? "Couldn't upload your recording. It’s still saved here; try again.");
  return data;
}

/** Same-origin bounded chunks work without media-host CORS or oversized
 * hosting requests. Progress counts only bytes acknowledged by the server. */
export async function uploadRecording(assignmentId: string, file: File, onProgress: (value: number) => void): Promise<string> {
  const endpoint = `/api/assignments/${assignmentId}/media`;
  const { ticket } = await responseData(await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: file.name, size: file.size, contentType: file.type }) }));
  if (typeof ticket !== "string") throw new Error("Couldn't prepare your recording upload. Try again.");
  for (let offset = 0; offset < file.size; offset += RECORDING_CHUNK_BYTES) {
    const chunk = file.slice(offset, offset + RECORDING_CHUNK_BYTES);
    let sent = false;
    for (let attempt = 0; attempt < 3 && !sent; attempt++) {
      const form = new FormData();
      form.set("ticket", ticket); form.set("offset", String(offset)); form.set("chunk", chunk, "recording-part");
      let response: Response;
      try { response = await fetch(endpoint, { method: "POST", body: form }); }
      catch (error) { if (attempt < 2) continue; throw error; }
      if ((response.status >= 500 || response.status === 429) && attempt < 2) continue;
      const data = await responseData(response);
      if (data.received !== offset + chunk.size) throw new Error("Your school's recording service didn't confirm that part. Try again; your recording is kept.");
      sent = true;
    }
    onProgress(Math.min(1, (offset + chunk.size) / file.size));
  }
  return ticket;
}
