import { afterEach, describe, expect, it, vi } from "vitest";
import { uploadRecording } from "./upload-recording";
import { RECORDING_CHUNK_BYTES } from "./media-recording";

afterEach(() => vi.unstubAllGlobals());
const json = (value: unknown, status = 200) => new Response(JSON.stringify(value), { status });
describe("recording upload acknowledgements", () => {
  it("retries a failed part at the same offset and advances only after acknowledgement", async () => {
    const requests: FormData[] = [];
    let failures = 1;
    const fetcher = vi.fn(async (_url: string, init: RequestInit) => {
      if (typeof init.body === "string") return json({ ticket: "opaque" });
      const form = init.body as FormData;
      requests.push(form);
      if (failures-- > 0) return json({ error: "busy" }, 503);
      return json({ received: Number(form.get("offset")) + (form.get("chunk") as Blob).size });
    });
    vi.stubGlobal("fetch", fetcher);
    const progress = vi.fn();
    const file = new File([new Uint8Array(RECORDING_CHUNK_BYTES + 20)], "voice.webm", { type: "audio/webm" });
    await expect(uploadRecording("assignment", file, progress)).resolves.toBe("opaque");
    expect(requests.map(form => form.get("offset"))).toEqual(["0", "0", String(RECORDING_CHUNK_BYTES)]);
    expect(progress.mock.calls).toEqual([[RECORDING_CHUNK_BYTES / file.size], [1]]);
  });
  it("never claims progress when the service acknowledges the wrong byte count", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(json({ ticket: "opaque" })).mockResolvedValueOnce(json({ received: 0 })));
    const progress = vi.fn();
    await expect(uploadRecording("assignment", new File(["voice"], "voice.webm", { type: "audio/webm" }), progress)).rejects.toThrow("didn't confirm");
    expect(progress).not.toHaveBeenCalled();
  });
  it("keeps permanent upload failures from reaching final submission", async () => {
    const fetcher = vi.fn().mockResolvedValueOnce(json({ ticket: "opaque" })).mockResolvedValueOnce(json({ error: "School disabled uploads" }, 422));
    vi.stubGlobal("fetch", fetcher);
    await expect(uploadRecording("assignment", new File(["voice"], "voice.webm"), vi.fn())).rejects.toThrow("School disabled uploads");
    expect(fetcher).toHaveBeenCalledTimes(2);
  });
});
