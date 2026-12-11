/**
 * The homework scanner is the Genius Scan Web SDK (The Grizzly Labs,
 * commercial licence, see docs/SCANNER_OPTIONS.md and LICENSES.md): its own
 * camera screen (live page outline, auto capture), its own review (crop,
 * rotate, filters, add page) and its own PDF. Everything runs on the phone;
 * no page leaves it.
 *
 * Loaded only when a student taps Scan (about 2.5 MB gzipped, its own
 * chunk), so no page pays for it up front. Keys are per hostname:
 * NEXT_PUBLIC_SCANNER_LICENSE is "host=key,host=key" (or one bare key).
 * Without a key for this host the SDK runs in demo mode: it works for 60
 * seconds after it loads, then needs a page reload.
 */
import { licenseFor, MAX_SCAN_PDF, shrinkStep } from "@/lib/scan/files";

type Sdk = typeof import("@thegrizzlylabs/web-geniusscan-sdk");
type Source = "camera" | "gallery" | "image";

export type ScanResult = { pdf: Blob; pages: number; firstPage: Blob };
export class ScannerUnavailable extends Error {}

/** Docket's dark palette: the scanner is always a dark camera screen. */
const LOOK = { backgroundColor: "#191919", foregroundColor: "#e9e9e7", highlightColor: "#5b9eff" } as const;

let sdk: Promise<Sdk> | null = null;
let loadedAt = 0;
export function loadScanner(): Promise<Sdk> {
  sdk ??= import("@thegrizzlylabs/web-geniusscan-sdk").then(async (m) => {
    const key = licenseFor(location.hostname, process.env.NEXT_PUBLIC_SCANNER_LICENSE);
    if (key) await m.setLicenseKey(key).catch(() => {});
    loadedAt = Date.now();
    return m;
  }).catch((e) => { sdk = null; throw e; });
  return sdk;
}

/** Is there a licence key for this host? (Demo mode otherwise.) */
export const hasLicense = () => !!licenseFor(location.hostname, process.env.NEXT_PUBLIC_SCANNER_LICENSE);

/** Demo mode stops after 60 s; past that the SDK needs a reload. */
export const demoExpired = () => !hasLicense() && loadedAt > 0 && Date.now() - loadedAt > 58_000;

/** Is the camera blocked for this site? (Then we go straight to photos.) */
export async function cameraBlocked(): Promise<boolean> {
  if (!navigator.mediaDevices?.getUserMedia) return true;
  try {
    const p = await navigator.permissions?.query({ name: "camera" as PermissionName });
    return p?.state === "denied";
  } catch {
    return false;
  }
}

/** Tag the SDK's full-screen layer so Docket's font applies to it (it has no
 * class names of its own and no shadow root). */
function tagLayer(): () => void {
  const html = document.documentElement;
  html.setAttribute("data-scanning", "");
  clearTimeout(untagTimer);
  const mark = (n: Node) => { if (n instanceof HTMLElement && n.parentElement === document.body && !n.id && !n.hasAttribute("data-docket")) n.setAttribute("data-scan-layer", ""); };
  const mo = new MutationObserver((list) => list.forEach((m) => m.addedNodes.forEach(mark)));
  mo.observe(document.body, { childList: true });
  return () => {
    mo.disconnect();
    // Windows underneath stay put through the closing tap's click.
    untagTimer = setTimeout(() => html.removeAttribute("data-scanning"), 600);
  };
}
let untagTimer: ReturnType<typeof setTimeout> | undefined;

const toBlob = (d: Blob | ArrayBuffer | Uint8Array, type: string) => (d instanceof Blob ? d : new Blob([d as BlobPart], { type }));

/**
 * Run the SDK's scan flow. Resolves null when the student closes it without
 * a page. `source` "image" runs one photo through the SDK's crop/enhance
 * step (photo upload fallback).
 */
export async function scan(opts: { source: Source; image?: Blob; title: string }): Promise<ScanResult | null> {
  if (demoExpired()) throw new ScannerUnavailable("demo");
  const untag = tagLayer();
  let m: Sdk;
  try {
    m = await loadScanner();
  } catch (e) {
    untag();
    throw e;
  }
  try {
    const r = await m.scanWithConfiguration({
      ...LOOK,
      source: opts.source,
      ...(opts.image ? { sourceImage: opts.image } : {}),
      multiPage: opts.source === "camera",
      multiPageFormat: "pdf",
      pdfPageSize: "letter",
      pdfTitle: opts.title,
      jpegQuality: 72,
      defaultFilter: "automatic",
    });
    const scans = r?.scans ?? [];
    if (!scans.length) return null;
    const pages = scans.map((s) => toBlob(s.enhancedImage.data, "image/jpeg"));
    let pdf = r.multiPageDocument ? toBlob(r.multiPageDocument.data, "application/pdf") : await m.generatePDFFromImages(pages, "letter", opts.title);
    if (pdf.size > MAX_SCAN_PDF) pdf = await shrink(m, pages, opts.title);
    return { pdf, pages: pages.length, firstPage: pages[0] };
  } catch (e) {
    if (e instanceof m.UnsupportedBrowserError) throw new ScannerUnavailable(e.message);
    if (e instanceof m.MissingLicenseKeyError || e instanceof m.InvalidLicenseKeyError) throw new ScannerUnavailable("demo");
    throw e;
  } finally {
    untag();
  }
}

/** Pages to one PDF (photos picked in the iPhone fallback, or a re-make). */
export async function pdfFromImages(images: Blob[], title: string): Promise<Blob> {
  const m = await loadScanner();
  const pdf = await m.generatePDFFromImages(images, "letter", title);
  return pdf.size > MAX_SCAN_PDF ? shrink(m, images, title) : pdf;
}

/** Re-encode the pages smaller until the PDF fits under 10 MB. */
async function shrink(m: Sdk, pages: Blob[], title: string): Promise<Blob> {
  let step = { side: 2000, quality: 0.72 };
  for (let i = 0; i < 5; i++) {
    const small = await Promise.all(pages.map((p) => reencode(p, step.side, step.quality)));
    const pdf = await m.generatePDFFromImages(small, "letter", title);
    if (pdf.size <= MAX_SCAN_PDF) return pdf;
    step = shrinkStep(step);
  }
  throw new Error("too big");
}

async function reencode(img: Blob, side: number, quality: number): Promise<Blob> {
  const bmp = await createImageBitmap(img);
  const k = Math.min(1, side / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * k);
  c.height = Math.round(bmp.height * k);
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("encode"))), "image/jpeg", quality));
}
