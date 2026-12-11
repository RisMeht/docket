/* Makes realistic test photos for the scanner's page detection: a homework
 * page in perspective on hard backgrounds (light and white desks, clutter,
 * shadows, carpet), with camera blur, noise and JPEG, plus the true corners.
 * npx tsx scripts/perf/scan-bench-images.mts <outDir>
 */
import sharp from "sharp";
import { mkdirSync, writeFileSync } from "node:fs";
import { applyH, homography, type Pt, type Quad } from "../../src/lib/scan/geometry";

const out = process.argv[2] ?? "perf-artifacts/scan/bench";
mkdirSync(out, { recursive: true });
const W = 1080, H = 1440; // a phone's 4:3 photo, portrait, scaled down

let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

async function pageImage(): Promise<{ data: Buffer; w: number; h: number }> {
  const w = 850, h = 1100;
  const lines = Array.from({ length: 30 }, (_, i) => `<line x1="0" x2="${w}" y1="${110 + i * 33}" y2="${110 + i * 33}" stroke="#a9c4e8" stroke-width="2"/>`).join("");
  const text = ["Algebra II - HW 7.3", "1) 2x + 5 = 17 -> x = 6", "2) 3(x - 4) = 2x + 1", "3) x^2 - 5x + 6 = 0", "x = 2 or x = 3", "4) log2(32) = 5", "5) f(x) = 2x^2 - 3", "6) slope = 8/4 = 2", "7) sqrt(49) + 9 = 16"]
    .map((t, i) => `<text x="120" y="${170 + i * 66}" font-family="Marker Felt, Comic Sans MS, cursive" font-size="34" fill="#1b2a6b">${t}</text>`).join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="100%" height="100%" fill="#fbfbf7"/>${lines}<line x1="95" x2="95" y1="0" y2="${h}" stroke="#e59a9a" stroke-width="2"/>${text}</svg>`;
  const data = await sharp(Buffer.from(svg)).removeAlpha().raw().toBuffer();
  return { data, w, h };
}

type Bg = (x: number, y: number) => [number, number, number];
const noise = (x: number, y: number, s: number) => { const n = Math.sin(x * 12.9898 + y * 78.233 + s) * 43758.5453; return n - Math.floor(n); };
const BGS: Record<string, Bg> = {
  wood: (x, y) => { const g = 0.5 + 0.5 * Math.sin(x * 0.02 + Math.sin(y * 0.004) * 6); return [110 + 50 * g, 70 + 30 * g, 40 + 15 * g]; },
  lightdesk: (x, y) => { const v = 205 + 10 * noise(x >> 2, y >> 2, 1); return [v, v - 4, v - 12]; },
  whitedesk: (x, y) => { const v = 228 + 8 * noise(x >> 1, y >> 1, 2); return [v, v, v - 3]; },
  carpet: (x, y) => { const v = 90 + 60 * noise(x, y, 3); return [v * 0.7, v * 0.75, v]; },
  graytable: (x, y) => { const v = 150 + 12 * noise(x >> 3, y >> 3, 4); return [v, v, v + 4]; },
};

function clutter(img: Float32Array, kind: string) {
  if (kind !== "clutter") return;
  const rect = (x0: number, y0: number, x1: number, y1: number, c: [number, number, number]) => {
    for (let y = Math.max(0, y0); y < Math.min(H, y1); y++) for (let x = Math.max(0, x0); x < Math.min(W, x1); x++) { const i = (y * W + x) * 3; img[i] = c[0]; img[i + 1] = c[1]; img[i + 2] = c[2]; }
  };
  rect(20, 60, 300, 260, [40, 60, 160]); // a notebook
  rect(860, 900, 1080, 1440, [230, 230, 225]); // another sheet at the edge
  rect(700, 40, 1060, 70, [240, 200, 30]); // a pencil
  rect(0, 1300, 400, 1440, [30, 30, 30]); // a laptop corner
}

async function make(name: string, bg: string, q: Quad, opts: { shadow?: boolean; warm?: boolean; dim?: number; blur?: number }) {
  const page = await pageImage();
  const img = new Float32Array(W * H * 3);
  const f = BGS[bg === "clutter" ? "wood" : bg];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const c = f(x, y); const i = (y * W + x) * 3; img[i] = c[0]; img[i + 1] = c[1]; img[i + 2] = c[2]; }
  clutter(img, bg);
  // Draw the page: map each photo pixel back to the flat page.
  const Hm = homography(q, [{ x: 0, y: 0 }, { x: page.w, y: 0 }, { x: page.w, y: page.h }, { x: 0, y: page.h }]);
  const xs = q.map((p) => p.x), ys = q.map((p) => p.y);
  for (let y = Math.max(0, Math.floor(Math.min(...ys))); y < Math.min(H, Math.ceil(Math.max(...ys))); y++)
    for (let x = Math.max(0, Math.floor(Math.min(...xs))); x < Math.min(W, Math.ceil(Math.max(...xs))); x++) {
      const p = applyH(Hm, { x, y });
      if (p.x < 0 || p.y < 0 || p.x >= page.w || p.y >= page.h) continue;
      const s = (Math.floor(p.y) * page.w + Math.floor(p.x)) * 3, i = (y * W + x) * 3;
      img[i] = page.data[s]; img[i + 1] = page.data[s + 1]; img[i + 2] = page.data[s + 2];
    }
  // Light: a phone's shadow across one side, warm lamp, dim room, vignette.
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let k = 1 - 0.25 * (((x - W / 2) ** 2 + (y - H / 2) ** 2) / ((W / 2) ** 2 + (H / 2) ** 2));
    if (opts.shadow) k *= x + y * 0.4 < 650 ? 0.55 : 1;
    if (opts.dim) k *= opts.dim;
    const i = (y * W + x) * 3;
    img[i] *= k * (opts.warm ? 1.08 : 1); img[i + 1] *= k; img[i + 2] *= k * (opts.warm ? 0.8 : 1);
  }
  const buf = Buffer.alloc(W * H * 3);
  for (let i = 0; i < buf.length; i++) buf[i] = Math.max(0, Math.min(255, img[i] + (noise(i, i >> 7, 9) - 0.5) * 14));
  await sharp(buf, { raw: { width: W, height: H, channels: 3 } }).blur(opts.blur ?? 1.1).jpeg({ quality: 82 }).toFile(`${out}/${name}.jpg`);
  return { name, file: `${name}.jpg`, quad: q };
}

const jitter = (q: Quad, j: number): Quad => q.map((p) => ({ x: p.x + (rnd() - 0.5) * j, y: p.y + (rnd() - 0.5) * j })) as Quad;
const flat: Quad = [{ x: 170, y: 240 }, { x: 910, y: 260 }, { x: 930, y: 1220 }, { x: 150, y: 1200 }];
const tilted: Quad = [{ x: 230, y: 300 }, { x: 860, y: 230 }, { x: 990, y: 1260 }, { x: 80, y: 1180 }];
const far: Quad = [{ x: 330, y: 470 }, { x: 760, y: 480 }, { x: 780, y: 1040 }, { x: 310, y: 1020 }];
const close: Quad = [{ x: 40, y: 90 }, { x: 1040, y: 70 }, { x: 1060, y: 1390 }, { x: 25, y: 1370 }];
const rotated: Quad = [{ x: 330, y: 150 }, { x: 1000, y: 470 }, { x: 700, y: 1330 }, { x: 60, y: 1010 }];

const cases: Array<[string, string, Quad, Parameters<typeof make>[3]]> = [];
for (const bg of ["wood", "lightdesk", "whitedesk", "carpet", "graytable", "clutter"])
  for (const [qn, q] of [["flat", flat], ["tilted", tilted], ["far", far], ["close", close], ["rotated", rotated]] as const)
    cases.push([`${bg}-${qn}`, bg, jitter(q, 40), {}]);
cases.push(["wood-shadow", "wood", jitter(tilted, 30), { shadow: true }]);
cases.push(["lightdesk-shadow", "lightdesk", jitter(flat, 30), { shadow: true }]);
cases.push(["graytable-warmdim", "graytable", jitter(tilted, 30), { warm: true, dim: 0.45 }]);
cases.push(["carpet-dim-blur", "carpet", jitter(flat, 30), { dim: 0.5, blur: 2.5 }]);
cases.push(["whitedesk-shadow", "whitedesk", jitter(tilted, 30), { shadow: true }]);

const truth = [];
for (const c of cases) truth.push(await make(...c));
writeFileSync(`${out}/truth.json`, JSON.stringify({ width: W, height: H, cases: truth }, null, 1));
console.log(`${truth.length} photos in ${out}`);
