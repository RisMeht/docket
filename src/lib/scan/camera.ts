/*
 * The scanner's camera: the back camera's whole 4:3 picture at its full size (asking for
 * 16:9 makes phones crop the sensor, so the view looked zoomed in), sharp,
 * unzoomed, with continuous focus, and the flashlight where the browser lets a page use it
 * (Chrome on Android; Safari and others on iOS 17.4+).
 */
export type Flash = "auto" | "on" | "off";

import { STREAM } from "@/lib/scan/budget";

type TorchCaps = MediaTrackCapabilities & { torch?: boolean; focusMode?: string[]; zoom?: { min: number; max: number } };

/** The constraints each stream was opened with: every later change (the
 * flashlight) repeats them, because applyConstraints replaces the whole set
 * and Safari falls back to 640x480 for anything left out (the preview
 * shrank and went soft when the flash came on). */
const opened = new WeakMap<MediaStreamTrack, MediaTrackConstraints>();

export async function openCamera(): Promise<MediaStream> {
  const video: MediaTrackConstraints = { facingMode: { ideal: "environment" }, width: { ideal: STREAM.width }, height: { ideal: STREAM.height }, aspectRatio: { ideal: 4 / 3 } };
  const tries: MediaStreamConstraints[] = [
    // 1920x1440 and no bigger. The live loop copies a frame onto a canvas
    // every 60 ms; at 12 MP (4032x3024, tried in 3.17.0) an iPhone stalls on
    // that copy (no outline, "Opening the camera…" stuck), and three
    // full-size frames at capture used enough memory for iOS to kill the
    // page (it went grey). Full-size stills come from takePhoto instead,
    // where the browser has it (grabStill).
    { audio: false, video },
    { audio: false, video: { facingMode: { ideal: "environment" } } },
    { audio: false, video: true },
  ];
  let last: unknown;
  for (const c of tries) {
    try {
      const s = await navigator.mediaDevices.getUserMedia(c);
      const track = s.getVideoTracks()[0];
      opened.set(track, typeof c.video === "object" ? c.video : {});
      const caps = (track.getCapabilities?.() ?? {}) as TorchCaps;
      const now = (track.getSettings?.() ?? {}) as MediaTrackSettings & { focusMode?: string; zoom?: number };
      const set: Record<string, unknown> = {};
      // Only what isn't already so: every applyConstraints can make a phone
      // reconfigure the camera (a black blink).
      if (caps.focusMode?.includes("continuous") && now.focusMode && now.focusMode !== "continuous") set.focusMode = "continuous";
      // Some phones open zoomed in; 1x is the normal lens's full view.
      if (caps.zoom && caps.zoom.min <= 1 && caps.zoom.max >= 1 && now.zoom !== undefined && now.zoom !== 1) set.zoom = 1;
      if (Object.keys(set).length) await applyTrack(track, set);
      return s;
    } catch (e) {
      last = e;
      if (e instanceof DOMException && (e.name === "NotAllowedError" || e.name === "SecurityError")) throw e;
    }
  }
  throw last;
}

/** A change to the camera that keeps its size (see `opened`). */
function applyTrack(track: MediaStreamTrack, set: Record<string, unknown>) {
  return track.applyConstraints({ ...(opened.get(track) ?? {}), advanced: [set as MediaTrackConstraintSet] }).catch(() => {});
}

export function torchSupported(stream: MediaStream | null): boolean {
  const t = stream?.getVideoTracks()[0];
  return !!t && !!((t.getCapabilities?.() ?? {}) as TorchCaps).torch;
}

export async function setTorch(stream: MediaStream | null, on: boolean): Promise<boolean> {
  const t = stream?.getVideoTracks()[0];
  if (!t || !torchSupported(stream)) return false;
  const before = (t.getSettings?.() ?? {}) as MediaTrackSettings & { torch?: boolean };
  if (before.torch === on) return true;
  try {
    await t.applyConstraints({ ...(opened.get(t) ?? {}), advanced: [{ torch: on } as MediaTrackConstraintSet] });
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

type PhotoCapture = { takePhoto: (s?: { imageWidth?: number; imageHeight?: number; fillLightMode?: string }) => Promise<Blob>; getPhotoCapabilities: () => Promise<{ imageWidth?: { max: number }; imageHeight?: { max: number } }> };

const wait = <T,>(p: Promise<T>, ms: number) => Promise.race([p, new Promise<null>((r) => setTimeout(() => r(null), ms))]);

/** One frame of the video at its full size. */
function frameCanvas(v: HTMLVideoElement): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = v.videoWidth; c.height = v.videoHeight;
  c.getContext("2d", { willReadFrequently: true })!.drawImage(v, 0, 0);
  return c;
}
const nextFrame = (v: HTMLVideoElement) => new Promise<void>((r) => {
  const rv = (v as HTMLVideoElement & { requestVideoFrameCallback?: (cb: () => void) => number }).requestVideoFrameCallback;
  if (rv) rv.call(v, () => r()); else setTimeout(r, 40);
});

/**
 * The page as a photo, not a video frame, kept as one JPEG (a few hundred
 * KB, not a 10 MB bitmap). Where the browser can take a real still
 * (ImageCapture.takePhoto: Chrome on Android), that's used at the camera's
 * top photo size; its picture must match the video's shape so the live
 * outline still fits (checked again when the page is made). Otherwise
 * (Safari) 3 frames are taken ~one frame apart at the stream's size and the
 * sharpest is kept; only the best frame stays in memory, and only until
 * it's encoded. `score` rates a frame's sharpness (lib/scan/sharpness).
 */
export async function grabStill(v: HTMLVideoElement, stream: MediaStream | null, score: (c: HTMLCanvasElement) => number, torchOn = false): Promise<{ src: Blob; how: "photo" | "frames"; w: number; h: number }> {
  const track = stream?.getVideoTracks()[0];
  const IC = (globalThis as unknown as { ImageCapture?: new (t: MediaStreamTrack) => PhotoCapture }).ImageCapture;
  // takePhoto turns the flashlight off on some phones; keep frames then.
  if (IC && track && !torchOn) {
    try {
      const ic = new IC(track);
      const caps = await wait(ic.getPhotoCapabilities(), 800);
      const maxW = caps?.imageWidth?.max ?? 0, maxH = caps?.imageHeight?.max ?? 0;
      const sameShape = maxW && maxH && Math.abs(maxW / maxH - v.videoWidth / v.videoHeight) < 0.02;
      if (sameShape && maxW > v.videoWidth) {
        const blob = await wait(ic.takePhoto({ imageWidth: maxW, imageHeight: maxH, fillLightMode: "off" }), 2500);
        if (blob && blob.size > 0) return { src: blob, how: "photo", w: maxW, h: maxH };
      }
    } catch {
      // fall back to frames
    }
  }
  let best: HTMLCanvasElement | null = null, bestScore = -1;
  for (let k = 0; k < 3; k++) {
    if (k) await nextFrame(v);
    const c = frameCanvas(v);
    const s = score(c);
    if (s > bestScore) {
      if (best) best.width = best.height = 0; // let the old one go now
      best = c; bestScore = s;
    } else c.width = c.height = 0;
  }
  const w = best!.width, h = best!.height;
  try {
    return { src: await toJpeg(best!, 0.92), how: "frames", w, h };
  } finally {
    best!.width = best!.height = 0;
  }
}

const toJpeg = (c: HTMLCanvasElement, q: number) => new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("encode"))), "image/jpeg", q));
