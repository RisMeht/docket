import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { beginMediaUpload, finishMediaUpload, uploadMediaChunk } from "./media-upload";
import { fetchCanvasMediaConfig, startCanvasMediaSession, registerCanvasMedia } from "./client";
import { assertPublicUrl } from "@/lib/net-guard";
import { RECORDING_CHUNK_BYTES } from "@/lib/media-recording";

vi.mock("./client", async importOriginal => ({ ...await importOriginal<typeof import("./client")>(), fetchCanvasMediaConfig: vi.fn(), startCanvasMediaSession: vi.fn(), registerCanvasMedia: vi.fn() }));
vi.mock("@/lib/net-guard", async importOriginal => ({ ...await importOriginal<typeof import("@/lib/net-guard")>(), assertPublicUrl: vi.fn(async (url: string) => new URL(url)) }));
const binding = { userId: "sample-user", assignmentId: "sample-assignment", connectionId: "sample-connection" };
const file = { name: "Reflection.webm", size: 10, contentType: "video/webm" };
const base = "https://school.instructure.com";
const fetcher = vi.fn();
const json = (value: unknown, status = 200) => new Response(JSON.stringify(value), { status, headers: { "content-type": "application/json" } });

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("CANVAS_TOKEN_ENCRYPTION_KEY", Buffer.alloc(32, 7).toString("base64"));
  vi.stubGlobal("fetch", fetcher);
  vi.mocked(fetchCanvasMediaConfig).mockResolvedValue({ enabled: true, domain: "media.school.example" });
  vi.mocked(startCanvasMediaSession).mockResolvedValue({ ks: "sample-media-session" });
  vi.mocked(registerCanvasMedia).mockResolvedValue("canvas-media-id");
  fetcher.mockReset().mockResolvedValue(json({ id: "upload-token" }));
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

describe("Canvas recording transport", () => {
  it("keeps credentials out of the returned ticket and media Authorization headers", async () => {
    const ticket = await beginMediaUpload(base, "sample-canvas-token", binding, file);
    expect(ticket).not.toContain("sample-media-session");
    expect(ticket).not.toContain("sample-canvas-token");
    const [url, init] = fetcher.mock.calls[0];
    expect(url).toBe("https://media.school.example/api_v3/index.php");
    expect(init.headers).toBeUndefined();
    expect(init.redirect).toBe("error");
    expect(init.body.get("ks")).toBe("sample-media-session");
  });

  it.each(["userId", "assignmentId", "connectionId"] as const)("rejects a ticket for another %s before any upload", async key => {
    const ticket = await beginMediaUpload(base, "sample-token", binding, file);
    fetcher.mockClear();
    await expect(uploadMediaChunk(ticket, { ...binding, [key]: "different" }, new Blob(["1234567890"]), 0)).rejects.toThrow("expired");
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("rejects expired and tampered tickets", async () => {
    const ticket = await beginMediaUpload(base, "sample-token", binding, file);
    await expect(uploadMediaChunk(ticket.slice(3), binding, new Blob(["1234567890"]), 0)).rejects.toThrow("expired");
    vi.useFakeTimers(); vi.setSystemTime(Date.now() + 3_600_001);
    await expect(uploadMediaChunk(ticket, binding, new Blob(["1234567890"]), 0)).rejects.toThrow("expired");
  });

  it("uploads bounded parts with explicit offsets and only finalizes the last part", async () => {
    const size = RECORDING_CHUNK_BYTES + 12;
    const ticket = await beginMediaUpload(base, "sample-token", binding, { ...file, size });
    fetcher.mockClear().mockImplementation(async () => json({ status: 1 }));
    await uploadMediaChunk(ticket, binding, new Blob([new Uint8Array(RECORDING_CHUNK_BYTES)]), 0);
    await uploadMediaChunk(ticket, binding, new Blob([new Uint8Array(12)]), RECORDING_CHUNK_BYTES);
    const first = fetcher.mock.calls[0][1].body as FormData, last = fetcher.mock.calls[1][1].body as FormData;
    expect([first.get("resume"), first.get("finalChunk"), first.get("resumeAt")]).toEqual(["0", "0", "0"]);
    expect([last.get("resume"), last.get("finalChunk"), last.get("resumeAt")]).toEqual(["1", "1", String(RECORDING_CHUNK_BYTES)]);
  });

  it("rejects oversize, short middle parts and invalid offsets", async () => {
    const ticket = await beginMediaUpload(base, "sample-token", binding, { ...file, size: RECORDING_CHUNK_BYTES + 12 });
    await expect(uploadMediaChunk(ticket, binding, new Blob(["short"]), 0)).rejects.toThrow("part");
    await expect(uploadMediaChunk(ticket, binding, new Blob(["x"]), -1)).rejects.toThrow("part");
    await expect(uploadMediaChunk(ticket, binding, new Blob([new Uint8Array(RECORDING_CHUNK_BYTES + 1)]), 0)).rejects.toThrow("part");
  });

  it("recovers a lost final acknowledgement only after the stored byte count is confirmed", async () => {
    const ticket = await beginMediaUpload(base, "sample-token", binding, file);
    fetcher.mockRejectedValueOnce(new Error("lost acknowledgement")).mockResolvedValueOnce(json({ status: 2, uploadedFileSize: 10 }));
    await expect(uploadMediaChunk(ticket, binding, new Blob(["1234567890"]), 0)).resolves.toBeUndefined();
  });

  it("does not create a media entry for an incomplete upload", async () => {
    const ticket = await beginMediaUpload(base, "sample-token", binding, file);
    fetcher.mockClear().mockResolvedValue(json({ status: 1, uploadedFileSize: 5 }));
    await expect(finishMediaUpload(ticket, binding, base, "sample-token", 44)).rejects.toThrow("hasn't finished");
    expect(registerCanvasMedia).not.toHaveBeenCalled();
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it.each([["video/webm", "1", "video"], ["audio/mp4", "5", "audio"]])("registers the completed %s with Canvas and uses its canonical media id", async (contentType, mediaType, kind) => {
    const ticket = await beginMediaUpload(base, "sample-token", binding, { ...file, contentType });
    fetcher.mockResolvedValueOnce(json({ status: 2, uploadedFileSize: 10 })).mockResolvedValueOnce(json({ id: "kaltura-entry" }));
    const result = await finishMediaUpload(ticket, binding, base, "sample-token", 44);
    expect(fetcher.mock.calls.at(-1)?.[1].body.get("mediaEntry:mediaType")).toBe(mediaType);
    expect(registerCanvasMedia).toHaveBeenCalledWith(base, "sample-token", 44, "kaltura-entry", kind);
    expect(result).toEqual({ submission_type: "media_recording", media_comment_id: "canvas-media-id", media_comment_type: kind });
  });

  it("rejects disabled schools and unsafe media addresses before sending a media session", async () => {
    vi.mocked(fetchCanvasMediaConfig).mockResolvedValueOnce({ enabled: false });
    await expect(beginMediaUpload(base, "sample-token", binding, file)).rejects.toThrow("hasn't enabled");
    vi.mocked(fetchCanvasMediaConfig).mockResolvedValueOnce({ enabled: true, domain: "http://127.0.0.1" });
    await expect(beginMediaUpload(base, "sample-token", binding, file)).rejects.toThrow();
    expect(startCanvasMediaSession).not.toHaveBeenCalled();
  });

  it("treats a Kaltura API exception inside a 200 response as failure", async () => {
    fetcher.mockResolvedValueOnce(json({ objectType: "KalturaAPIException", code: "INVALID_KS", message: "private-details" }));
    await expect(beginMediaUpload(base, "sample-token", binding, file)).rejects.toThrow("couldn't finish");
  });

  it("validates each media destination through the network guard", async () => {
    await beginMediaUpload(base, "sample-token", binding, file);
    expect(assertPublicUrl).toHaveBeenCalledWith("https://media.school.example/api_v3/index.php");
  });
});
