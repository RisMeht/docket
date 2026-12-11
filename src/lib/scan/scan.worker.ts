/// <reference lib="webworker" />
import { renderPage, type RenderJob } from "@/lib/scan/render";

/* The scanner's darkroom: flattening, filters and JPEG encoding off the
 * main thread, so the camera keeps moving while pages are made. */
type In = { id: number; job: RenderJob };
self.onmessage = async (ev: MessageEvent<In>) => {
  const { id, job } = ev.data;
  try {
    const r = await renderPage(job);
    (self as unknown as Worker).postMessage({ id, ok: true, ...r });
  } catch (e) {
    (self as unknown as Worker).postMessage({ id, ok: false, error: String(e) });
  }
};
