/// <reference lib="webworker" />
import { createEye } from "@/lib/scan/eye";

/* Page detection off the main thread, so the camera never stutters. */
type In = { type: "init"; base: string } | { type: "see"; id: number; frame: ImageBitmap; hint: import("@/lib/scan/geometry").Quad | null; wait: number };
let eye: ReturnType<typeof createEye> | null = null;
self.onmessage = async (ev: MessageEvent<In>) => {
  const m = ev.data;
  if (m.type === "init") { eye ??= createEye(m.base); eye.warm(); return; }
  try {
    const c = new OffscreenCanvas(m.frame.width, m.frame.height);
    c.getContext("2d", { willReadFrequently: true })!.drawImage(m.frame, 0, 0);
    m.frame.close();
    eye ??= createEye(self.location.origin);
    const seen = await eye.see(c, { hint: m.hint, wait: m.wait });
    self.postMessage({ id: m.id, ok: true, seen });
  } catch (e) {
    self.postMessage({ id: m.id, ok: false, error: String(e) });
  }
};
