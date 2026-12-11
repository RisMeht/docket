/*
 * Builds a fake rear-camera video of a homework page on a desk, for Chrome's
 * --use-file-for-fake-video-capture (scanner checks without a real camera).
 *
 *   node scripts/perf/fake-camera.mjs            -> perf-artifacts/scan/homework.y4m (+ .png)
 *   W=1280 H=720 NAME=webcam node scripts/perf/fake-camera.mjs   (a laptop webcam)
 *
 * The page is drawn as HTML (lined paper, handwritten-style math), tilted in
 * 3D on a dark wooden desk with a soft shadow, then encoded as raw YUV 4:2:0
 * frames (Y4M) at 720x1280, 15 fps, with a little hand shake so detectors that
 * wait for "still" see the page settle after the first second.
 */
import { chromium } from "playwright";
import sharp from "sharp";
import { mkdirSync, writeFileSync, openSync, writeSync, closeSync } from "node:fs";

const OUT = "perf-artifacts/scan";
mkdirSync(OUT, { recursive: true });
const W = Number(process.env.W ?? 720), H = Number(process.env.H ?? 1280), FPS = 15, SECONDS = 6;
const NAME = process.env.NAME ?? "homework";

const lines = [
  "Algebra II · HW 7.3 · Due Fri",
  "1)  2x + 5 = 17  →  2x = 12  →  x = 6",
  "2)  3(x − 4) = 2x + 1  →  x = 13",
  "3)  x² − 5x + 6 = 0  →  (x−2)(x−3) = 0",
  "      x = 2  or  x = 3",
  "4)  log₂(32) = 5",
  "5)  f(x) = 2x² − 3,  f(4) = 29",
  "6)  slope of (1,2),(5,10): m = 8/4 = 2",
  "7)  √(49) + 3² = 7 + 9 = 16",
  "8)  y = mx + b,  b = −1",
];

const html = `<!doctype html><html><body style="margin:0;width:${W}px;height:${H}px;overflow:hidden;
background:radial-gradient(ellipse at 40% 35%,#7a5536 0%,#5b3d25 55%,#3b2616 100%);">
<div style="position:absolute;inset:0;background:repeating-linear-gradient(92deg,rgba(0,0,0,.06) 0 3px,transparent 3px 11px),
repeating-linear-gradient(88deg,rgba(255,255,255,.035) 0 2px,transparent 2px 23px)"></div>
<div style="position:absolute;left:50%;top:50%;width:520px;height:690px;transform:translate(-50%,-48%) scale(${Math.min(1, H / 1000)}) perspective(1100px) rotateX(16deg) rotateZ(-7deg);
box-shadow:0 30px 60px rgba(0,0,0,.55),0 8px 16px rgba(0,0,0,.35);
background:#fbfaf4 repeating-linear-gradient(180deg,transparent 0 33px,#a9c4e6 33px 34px);background-position:0 70px;">
<div style="position:absolute;left:56px;top:0;bottom:0;width:2px;background:#e59a9a"></div>
<div style="position:absolute;left:72px;top:52px;right:24px;font:600 22px/34px 'Bradley Hand','Segoe Print','Comic Sans MS',cursive;color:#1d2b5c">
${lines.map((l, i) => `<div style="${i === 0 ? "font-size:24px;margin-bottom:12px;text-decoration:underline" : ""}">${l}</div>`).join("")}
</div>
<div style="position:absolute;right:28px;top:14px;font:500 16px 'Bradley Hand',cursive;color:#1d2b5c">Name: Alex R.</div>
</div>
<div style="position:absolute;inset:0;background:radial-gradient(ellipse at 70% 15%,rgba(255,240,210,.18),transparent 55%)"></div>
</body></html>`;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: W, height: H } });
await page.setContent(html);
const png = await page.screenshot();
await browser.close();
writeFileSync(`${OUT}/${NAME}.png`, png);

const raw = await sharp(png).removeAlpha().raw().toBuffer();
const frames = FPS * SECONDS;
const fd = openSync(`${OUT}/${NAME}.y4m`, "w");
writeSync(fd, `YUV4MPEG2 W${W} H${H} F${FPS}:1 Ip A1:1 C420jpeg\n`);
const Y = Buffer.alloc(W * H), U = Buffer.alloc((W / 2) * (H / 2)), V = Buffer.alloc((W / 2) * (H / 2));
for (let f = 0; f < frames; f++) {
  // Hand shake for the first second, then still.
  const t = f / FPS;
  const dx = t < 1 ? Math.round(Math.sin(f * 1.7) * 9) : 0;
  const dy = t < 1 ? Math.round(Math.cos(f * 1.3) * 7) : 0;
  for (let y = 0; y < H; y++) {
    const sy = Math.min(H - 1, Math.max(0, y + dy));
    for (let x = 0; x < W; x++) {
      const sx = Math.min(W - 1, Math.max(0, x + dx));
      const i = (sy * W + sx) * 3;
      const r = raw[i], g = raw[i + 1], b = raw[i + 2];
      Y[y * W + x] = Math.max(0, Math.min(255, 0.299 * r + 0.587 * g + 0.114 * b));
      if ((x & 1) === 0 && (y & 1) === 0) {
        const j = (y / 2) * (W / 2) + x / 2;
        U[j] = Math.max(0, Math.min(255, 128 - 0.168736 * r - 0.331264 * g + 0.5 * b));
        V[j] = Math.max(0, Math.min(255, 128 + 0.5 * r - 0.418688 * g - 0.081312 * b));
      }
    }
  }
  writeSync(fd, "FRAME\n");
  writeSync(fd, Y); writeSync(fd, U); writeSync(fd, V);
}
closeSync(fd);
console.log(`${OUT}/${NAME}.y4m: ${frames} frames ${W}x${H}`);
