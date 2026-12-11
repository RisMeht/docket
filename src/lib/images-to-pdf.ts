/**
 * Photos and screenshots to one PDF, entirely in the browser, with no
 * library: each image is redrawn as a JPEG (white background, at most
 * 2200px on its long side) and embedded as its own page. Pages are Letter
 * sized, turned sideways for landscape images, with the image fitted
 * inside a small margin.
 */
const MAX_SIDE = 2200;
const QUALITY = 0.85;
const LONG = 792;
const SHORT = 612;
const MARGIN = 18;

export type Page = { jpeg: Uint8Array; w: number; h: number };

async function toJpeg(file: File): Promise<Page> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
  const w = Math.max(1, Math.round(bmp.width * scale));
  const h = Math.max(1, Math.round(bmp.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("No canvas");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(bmp, 0, 0, w, h);
  bmp.close();
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", QUALITY));
  if (!blob) throw new Error("Couldn't encode the image");
  return { jpeg: new Uint8Array(await blob.arrayBuffer()), w, h };
}

const enc = new TextEncoder();

export async function imagesToPdf(files: File[], name: string): Promise<File> {
  const pages = await Promise.all(files.map(toJpeg));
  const safe = name.replace(/[^\w .()-]+/g, "").trim().slice(0, 60) || "Scan";
  return jpegsToPdf(pages, `${safe}.pdf`);
}

/** JPEG pages (already encoded) to one PDF file named `fileName`. Scans use
 * `margin: 0`, so each page fills the sheet like a scanner's. */
export function jpegsToPdf(pages: Page[], fileName: string, { margin = MARGIN }: { margin?: number } = {}): File {
  const MARGIN_ = margin;
  const chunks: Uint8Array[] = [];
  const offsets: number[] = [];
  let length = 0;
  const push = (data: string | Uint8Array) => {
    const bytes = typeof data === "string" ? enc.encode(data) : data;
    chunks.push(bytes);
    length += bytes.length;
  };
  const object = (n: number, body: string | (() => void)) => {
    offsets[n] = length;
    push(`${n} 0 obj\n`);
    if (typeof body === "string") push(body);
    else body();
    push("\nendobj\n");
  };

  // 1 catalog, 2 page tree, then three objects per page (page, content, image).
  push("%PDF-1.4\n%\xE2\xE3\xCF\xD3\n");
  object(1, "<< /Type /Catalog /Pages 2 0 R >>");
  const kids = pages.map((_, i) => `${3 + i * 3} 0 R`).join(" ");
  object(2, `<< /Type /Pages /Kids [${kids}] /Count ${pages.length} >>`);

  pages.forEach((p, i) => {
    const pageN = 3 + i * 3;
    const contentN = pageN + 1;
    const imageN = pageN + 2;
    const landscape = p.w > p.h;
    const pw = landscape ? LONG : SHORT;
    const ph = landscape ? SHORT : LONG;
    const fit = Math.min((pw - MARGIN_ * 2) / p.w, (ph - MARGIN_ * 2) / p.h);
    const dw = +(p.w * fit).toFixed(2);
    const dh = +(p.h * fit).toFixed(2);
    const x = +((pw - dw) / 2).toFixed(2);
    const y = +((ph - dh) / 2).toFixed(2);
    object(pageN, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pw} ${ph}] /Resources << /XObject << /Im${i} ${imageN} 0 R >> >> /Contents ${contentN} 0 R >>`);
    const content = `q ${dw} 0 0 ${dh} ${x} ${y} cm /Im${i} Do Q`;
    object(contentN, `<< /Length ${content.length} >>\nstream\n${content}\nendstream`);
    object(imageN, () => {
      push(`<< /Type /XObject /Subtype /Image /Width ${p.w} /Height ${p.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.jpeg.length} >>\nstream\n`);
      push(p.jpeg);
      push("\nendstream");
    });
  });

  const count = 3 + pages.length * 3;
  const xref = length;
  let table = `xref\n0 ${count}\n0000000000 65535 f \n`;
  for (let n = 1; n < count; n++) table += `${String(offsets[n]).padStart(10, "0")} 00000 n \n`;
  push(table);
  push(`trailer\n<< /Size ${count} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);

  const out = new Uint8Array(length);
  let at = 0;
  for (const c of chunks) {
    out.set(c, at);
    at += c.length;
  }
  return new File([out], fileName, { type: "application/pdf", lastModified: Date.now() });
}
