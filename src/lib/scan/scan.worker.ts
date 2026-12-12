/// <reference lib="webworker" />
import { refinePhoto, renderPage, type RenderJob } from "@/lib/scan/render";
import type { Quad } from "@/lib/scan/geometry";

/* The scanner's darkroom: flattening, filters and JPEG encoding off the
 * main thread, so the camera keeps moving while pages are made. */
type In = { id: number; job?: RenderJob; refine?: { source: ImageBitmap; quad: Quad } };
self.onmessage = async (ev: MessageEvent<In>) => {
  const { id, job, refine } = ev.data;
  try {
    if (refine) {
      const quad = refinePhoto(refine.source, refine.quad);
      refine.source.close();
      (self as unknown as Worker).postMessage({ id, ok: true, quad });
      return;
    }
    const r = await renderPage(job!);
    (self as unknown as Worker).postMessage({ id, ok: true, ...r });
  } catch (e) {
    (self as unknown as Worker).postMessage({ id, ok: false, error: String(e) });
  }
};
