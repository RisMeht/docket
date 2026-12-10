"use client";
/**
 * Finds a sheet of paper in a frame with OpenCV.js (Apache-2.0), loaded
 * only when the scanner opens. If OpenCV can't load, detection just returns
 * null and the student drags the corners themselves.
 */
import { orderCorners, type Quad } from "@/lib/scan/geometry";

type CV = any; // eslint-disable-line @typescript-eslint/no-explicit-any
let cvPromise: Promise<CV | null> | null = null;

// Served from public/vendor (scripts/copy-opencv.mjs copies it at build).
export const OPENCV_URL = "/vendor/opencv-5.0.0-release.1.js";

export function loadCv(): Promise<CV | null> {
  cvPromise ??= new Promise<CV | null>((resolve) => {
    const w = window as unknown as { cv?: CV };
    const ready = async () => {
      const mod = w.cv;
      if (!mod) return resolve(null);
      if (typeof mod.then === "function" && !mod.Mat) return resolve(await mod);
      if (mod.Mat) return resolve(mod);
      mod.onRuntimeInitialized = () => resolve(mod);
    };
    if (w.cv) return void ready();
    const s = document.createElement("script");
    s.src = OPENCV_URL;
    s.async = true;
    s.onload = () => void ready();
    s.onerror = () => resolve(null);
    document.head.appendChild(s);
    setTimeout(() => resolve(null), 45_000);
  });
  return cvPromise;
}

/** The paper's outline in `canvas` pixels, or null. */
export function detectQuad(cv: CV, canvas: HTMLCanvasElement): Quad | null {
  const src = cv.imread(canvas);
  const gray = new cv.Mat(), edges = new cv.Mat(), contours = new cv.MatVector(), hier = new cv.Mat();
  const kernel = cv.Mat.ones(3, 3, cv.CV_8U);
  try {
    cv.cvtColor(src, gray, cv.COLOR_RGBA2GRAY);
    cv.GaussianBlur(gray, gray, new cv.Size(5, 5), 0);
    cv.Canny(gray, edges, 60, 180);
    cv.dilate(edges, edges, kernel);
    cv.findContours(edges, contours, hier, cv.RETR_LIST, cv.CHAIN_APPROX_SIMPLE);
    const minArea = canvas.width * canvas.height * 0.15;
    let best: Quad | null = null, bestArea = 0;
    for (let i = 0; i < contours.size(); i++) {
      const c = contours.get(i);
      const area = cv.contourArea(c);
      if (area > minArea && area > bestArea) {
        const approx = new cv.Mat();
        cv.approxPolyDP(c, approx, 0.02 * cv.arcLength(c, true), true);
        if (approx.rows === 4 && cv.isContourConvex(approx)) {
          const pts = [0, 1, 2, 3].map((k) => ({ x: approx.data32S[k * 2], y: approx.data32S[k * 2 + 1] }));
          best = orderCorners(pts);
          bestArea = area;
        }
        approx.delete();
      }
      c.delete();
    }
    return best;
  } catch {
    return null;
  } finally {
    src.delete(); gray.delete(); edges.delete(); contours.delete(); hier.delete(); kernel.delete();
  }
}
