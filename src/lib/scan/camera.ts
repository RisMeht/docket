/*
 * The scanner's camera: the back camera's whole 4:3 picture (asking for
 * 16:9 makes phones crop the sensor, so the view looked zoomed in), sharp,
 * unzoomed, with continuous focus, and the flashlight where the browser lets a page use it
 * (Chrome on Android; Safari and others on iOS 17.4+).
 */
export type Flash = "auto" | "on" | "off";

type TorchCaps = MediaTrackCapabilities & { torch?: boolean; focusMode?: string[]; zoom?: { min: number; max: number } };

export async function openCamera(): Promise<MediaStream> {
  const tries: MediaStreamConstraints[] = [
    { audio: false, video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1440 }, aspectRatio: { ideal: 4 / 3 } } },
    { audio: false, video: { facingMode: { ideal: "environment" } } },
    { audio: false, video: true },
  ];
  let last: unknown;
  for (const c of tries) {
    try {
      const s = await navigator.mediaDevices.getUserMedia(c);
      const track = s.getVideoTracks()[0];
      const caps = (track.getCapabilities?.() ?? {}) as TorchCaps;
      const set: Record<string, unknown> = {};
      if (caps.focusMode?.includes("continuous")) set.focusMode = "continuous";
      // Some phones open zoomed in; 1x is the normal lens's full view.
      if (caps.zoom && caps.zoom.min <= 1 && caps.zoom.max >= 1) set.zoom = 1;
      if (Object.keys(set).length) await track.applyConstraints({ advanced: [set as MediaTrackConstraintSet] }).catch(() => {});
      return s;
    } catch (e) {
      last = e;
      if (e instanceof DOMException && (e.name === "NotAllowedError" || e.name === "SecurityError")) throw e;
    }
  }
  throw last;
}

export function torchSupported(stream: MediaStream | null): boolean {
  const t = stream?.getVideoTracks()[0];
  return !!t && !!((t.getCapabilities?.() ?? {}) as TorchCaps).torch;
}

export async function setTorch(stream: MediaStream | null, on: boolean): Promise<boolean> {
  const t = stream?.getVideoTracks()[0];
  if (!t || !torchSupported(stream)) return false;
  try {
    await t.applyConstraints({ advanced: [{ torch: on } as MediaTrackConstraintSet] });
    return true;
  } catch {
    return false;
  }
}

export const stopCamera = (s: MediaStream | null) => s?.getTracks().forEach((t) => t.stop());

/** Average brightness (0-255) of a small frame, sampled sparsely. */
export function brightness(g: CanvasRenderingContext2D, w: number, h: number): number {
  const d = g.getImageData(0, 0, w, h).data;
  let s = 0, n = 0;
  for (let i = 0; i < d.length; i += 4 * 17) { s += 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]; n++; }
  return n ? s / n : 128;
}

/** Auto flash: on when it's stayed dark, off again once it's clearly
 * bright (with the light on, the page itself gets brighter, so the "off"
 * bar is higher to keep it from flickering). */
export function autoTorch(on: boolean, light: number, darkFor: number): boolean {
  if (!on) return light < 70 && darkFor >= 900;
  return !(light > 185);
}
