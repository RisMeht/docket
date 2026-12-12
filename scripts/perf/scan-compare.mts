/* Old vs new scanner output for every photo in scanner-samples/ (prepared,
 * with the real detectors' guesses, by scan-bench.mjs into
 * perf-artifacts/scan/samples) plus synthetic shadow and glare pages.
 *   old = 3.16: a 1920x1440 video frame, outline from the 1000 px copy,
 *         1.2% inset, pages at 2000 px, the 3.16 filters (scan-enhance-v1.ts);
 *   new = the full still, corners refined on it, desk strips trimmed,
 *         pages at 2600 px, the new filters.
 * Writes docs/scanner-compare/img/*.jpg (gitignored) and data.json, which
 * docs/scanner-compare/index.html shows side by side.
 *   npx tsx scripts/perf/scan-compare.mts [samplesDir] */
import sharp from "sharp";
import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { flatSize, trimTable, warp, type Pixels, type Quad } from "../../src/lib/scan/geometry";
import { pick, refineStill, toGray } from "../../src/lib/scan/fit";
import { enhance, FILTERS, type ScanFilter } from "../../src/lib/scan/enhance";
import { enhance as enhanceOld } from "./scan-enhance-v1";
import { insetBy } from "../../src/lib/scan/render";

const dir = process.argv[2] ?? "perf-artifacts/scan/samples";
const OUT = "docs/scanner-compare";
mkdirSync(`${OUT}/img`, { recursive: true });

type Case = { name: string; rgba: Uint8ClampedArray; w: number; h: number; guesses: (Quad | null)[]; note: string };
const cases: Case[] = [];

// Real photos.
const truth = JSON.parse(readFileSync(`${dir}/truth.json`, "utf8"));
const res = JSON.parse(readFileSync(`${dir}/results.json`, "utf8"));
const NOTES: Record<string, string> = {
  IMG_1307: "Hand shadow across a worksheet",
  IMG_1308: "Hand shadow, warm lamp, page on a book",
  IMG_1309: "Glossy binder cover: glare and a phone's shadow",
  IMG_1310: "Ruled paper under striped light",
  IMG_1311: "Dim light, pencil",
  IMG_1312: "Graded rubric, big hand shadow, sideways",
};
for (const c of truth.cases) {
  const r = res.find((x: { name: string }) => x.name === c.name);
  const { data, info } = await sharp(`${dir}/${c.file}`).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const up = (q: Quad | null) => q && (q.map((p) => ({ x: p.x / r.k, y: p.y / r.k })) as Quad);
  cases.push({ name: c.name, rgba: new Uint8ClampedArray(data.buffer, data.byteOffset, data.length), w: info.width, h: info.height, guesses: [up(r.mq), up(r.cq)], note: NOTES[c.name] ?? "" });
}

// Synthetic: a page with pen, pencil, red pen and highlighter on a desk,
// then a bluish hand shadow, a warm lamp and a glare blob.
async function synthetic(kind: "shadow" | "glare") {
  const W = 3024, H = 4032, pw = 2300, ph = 2980, ox = 360, oy = 520;
  const lines = Array.from({ length: 26 }, (_, i) => {
    const y = 300 + i * 100;
    const ink = i % 7 === 3 ? "#c62828" : i % 5 === 2 ? "#777" : i % 6 === 4 ? "#1e4fb8" : "#151515";
    const hl = i % 9 === 5 ? `<rect x="180" y="${y - 62}" width="900" height="80" fill="#f6ef4c" opacity="0.75"/>` : "";
    return `${hl}<text x="180" y="${y}" font-family="Helvetica" font-size="${i % 5 === 2 ? 52 : 58}" fill="${ink}">${i % 5 === 2 ? "pencil: sin(2x) = 2 sin x cos x" : "The quick brown fox, 3x + 4 = 19, so x = 5"}</text>`;
  }).join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${pw}" height="${ph}"><rect width="100%" height="100%" fill="#f4f2ee"/>${lines}<line x1="120" y1="0" x2="120" y2="${ph}" stroke="#e48a8a" stroke-width="4"/></svg>`;
  const pg = await sharp(Buffer.from(svg)).ensureAlpha().raw().toBuffer();
  const d = new Uint8ClampedArray(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 4;
    const inPage = x >= ox && x < ox + pw && y >= oy && y < oy + ph;
    let r = 120, g = 82, b = 52; // desk
    if (inPage) { const j = ((y - oy) * pw + (x - ox)) * 4; r = pg[j]; g = pg[j + 1]; b = pg[j + 2]; }
    // Warm lamp falling off to the bottom right.
    const lamp = 0.95 - 0.35 * ((x / W + y / H) / 2);
    r *= lamp * 1.0; g *= lamp * 0.93; b *= lamp * 0.8;
    if (kind === "shadow") {
      // A hand: an ellipse palm plus four fingers, soft-edged, lit bluish.
      const blob = (cx: number, cy: number, rx: number, ry: number) => Math.hypot((x - cx) / rx, (y - cy) / ry);
      let m = blob(1700, 2500, 520, 700);
      for (let f = 0; f < 4; f++) m = Math.min(m, blob(1250 + f * 230, 1600 - Math.abs(f - 1.5) * 90, 90, 420));
      const s = 1 - Math.min(1, Math.max(0, (1.06 - m) / 0.12));
      const k = 0.42 + 0.58 * s;
      r *= k; g *= k + (1 - s) * 0.03; b *= k + (1 - s) * 0.1;
    } else {
      const m = Math.hypot((x - 1900) / 420, (y - 1500) / 300);
      const add = 150 * Math.exp(-m * m * 1.4);
      r += add; g += add; b += add;
    }
    // Sensor noise.
    const n = (Math.random() - 0.5) * 10;
    d[i] = r + n; d[i + 1] = g + n; d[i + 2] = b + n; d[i + 3] = 255;
  }
  const q: Quad = [{ x: ox, y: oy }, { x: ox + pw, y: oy }, { x: ox + pw, y: oy + ph }, { x: ox, y: oy + ph }];
  // The detector's guess, a little off, like a real one.
  const off = q.map((p, k) => ({ x: p.x + (k % 2 ? 14 : -10), y: p.y + (k < 2 ? 12 : -16) })) as Quad;
  cases.push({ name: `synthetic-${kind}`, rgba: d, w: W, h: H, guesses: [off], note: kind === "shadow" ? "Synthetic: bluish hand shadow + warm lamp" : "Synthetic: glare blob + warm lamp" });
}
await synthetic("shadow");
await synthetic("glare");

/** What the app does with a photo: the best guess, sharpened on 1000 px. */
function detect(c: Case, w: number, h: number): Quad | null {
  const k = 1000 / Math.max(c.w, c.h);
  const sw = Math.round(c.w * k), sh = Math.round(c.h * k);
  const small = new Uint8ClampedArray(sw * sh * 4);
  for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) {
    const i = (Math.min(c.h - 1, Math.round(y / k)) * c.w + Math.min(c.w - 1, Math.round(x / k))) * 4, o = (y * sw + x) * 4;
    small[o] = c.rgba[i]; small[o + 1] = c.rgba[i + 1]; small[o + 2] = c.rgba[i + 2]; small[o + 3] = 255;
  }
  const g = toGray(small, sw, sh);
  const r = pick(g, c.guesses.map((q) => q && (q.map((p) => ({ x: p.x * k, y: p.y * k })) as Quad)));
  return r ? (r.quad.map((p) => ({ x: (p.x / k) * (w / c.w), y: (p.y / k) * (h / c.h) })) as Quad) : null;
}

async function resize(c: Case, long: number): Promise<Pixels> {
  const k = long / Math.max(c.w, c.h);
  const { data, info } = await sharp(Buffer.from(c.rgba.buffer, c.rgba.byteOffset, c.rgba.length), { raw: { width: c.w, height: c.h, channels: 4 } })
    .resize(Math.round(c.w * k), Math.round(c.h * k)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data: new Uint8ClampedArray(data.buffer, data.byteOffset, data.length), width: info.width, height: info.height };
}
const jpeg = async (p: Pixels, file: string, q: number) => {
  const r = await sharp(Buffer.from(p.data.buffer, p.data.byteOffset, p.data.length), { raw: { width: p.width, height: p.height, channels: 4 } }).jpeg({ quality: Math.round(q * 100), mozjpeg: false }).toFile(file);
  return r.size;
};

type Row = { name: string; note: string; w: number; h: number; filters: { id: ScanFilter; label: string; oldFile: string; newFile: string; oldKB: number; newKB: number; ms: number }[]; refineMs: number; quadMoved: number; trimmed: string };
const rows: Row[] = [];
for (const c of cases) {
  // Old: the video frame.
  const frame = await resize(c, 1920);
  const oq = detect(c, frame.width, frame.height);
  if (!oq) { console.log(c.name, "no page found"); continue; }
  const cx = oq.reduce((s, p) => s + p.x, 0) / 4, cy = oq.reduce((s, p) => s + p.y, 0) / 4;
  const oldTrim = oq.map((p) => ({ x: p.x + (cx - p.x) * 0.012, y: p.y + (cy - p.y) * 0.012 })) as Quad;
  const os = flatSize(oq, 2000);
  const oldPage = warp(frame, oldTrim, os.w, os.h);
  // New: the full still.
  const full: Pixels = { data: c.rgba, width: c.w, height: c.h };
  const nq0 = detect(c, c.w, c.h)!;
  let t = performance.now();
  const nq = refineStill(c.rgba, c.w, c.h, nq0);
  const refineMs = performance.now() - t;
  const quadMoved = Math.max(...nq.map((p, i) => Math.hypot(p.x - nq0[i].x, p.y - nq0[i].y)));
  const ns = flatSize(nq, 2600);
  t = performance.now();
  const warped = warp(full, insetBy(nq, ns.w, ns.h), ns.w, ns.h);
  const newPage = trimTable(warped);
  const warpMs = performance.now() - t;
  const row: Row = { name: c.name, note: c.note, w: newPage.width, h: newPage.height, filters: [], refineMs: Math.round(refineMs), quadMoved: Math.round(quadMoved), trimmed: `${warped.width}x${warped.height} → ${newPage.width}x${newPage.height}` };
  for (const f of FILTERS) {
    const o = enhanceOld(oldPage, f.id);
    t = performance.now();
    const n = enhance(newPage, f.id);
    const ms = performance.now() - t + warpMs;
    const oldFile = `img/${c.name}-${f.id}-old.jpg`, newFile = `img/${c.name}-${f.id}-new.jpg`;
    const oldKB = Math.round((await jpeg(o, `${OUT}/${oldFile}`, 0.8)) / 1024);
    const newKB = Math.round((await jpeg(n, `${OUT}/${newFile}`, 0.82)) / 1024);
    row.filters.push({ id: f.id, label: f.label, oldFile, newFile, oldKB, newKB, ms: Math.round(ms) });
  }
  rows.push(row);
  console.log(c.name.padEnd(18), `${row.w}x${row.h}`, `refine ${row.refineMs} ms, moved ${row.quadMoved} px, trim ${row.trimmed}`, row.filters.map((f) => `${f.id} ${f.ms}ms ${f.oldKB}→${f.newKB}KB`).join(" | "));
}
writeFileSync(`${OUT}/data.json`, JSON.stringify({ made: new Date().toISOString(), rows }, null, 1));
if (!existsSync(`${OUT}/index.html`)) console.log("index.html missing");
