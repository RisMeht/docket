// Renders film.html frame by frame in Chrome (each frame is renderAt(t),
// then a screenshot), so timing is exact however slow the machine is.
//
//   node scripts/promo/render.mjs <out-folder> [fps=30] [--bar 1.875] [--scale 2] [--sub 4] [--at 1,10,33] [--part 1/4]
//
// --bar is seconds per bar for a song that isn't 120 BPM (beats.py prints
// it). --scale 2 renders 4K frames, for YouTube. --at writes just those
// moments, for checking the composition. --part 2/4 renders the second
// quarter of the frames, so four copies can run side by side.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const { chromium } = await import(process.env.PLAYWRIGHT_CORE ?? "playwright-core");
const OUT = process.argv[2];
if (!OUT) throw new Error("Usage: render.mjs <out-folder> [fps] [--at t1,t2]");
const fps = Number(process.argv[3] && !process.argv[3].startsWith("--") ? process.argv[3] : 30);
const atIndex = process.argv.indexOf("--at");
const only = atIndex > 0 ? process.argv[atIndex + 1].split(",").map(Number) : null;
const flag = (name, fallback) => (process.argv.includes(name) ? Number(process.argv[process.argv.indexOf(name) + 1]) : fallback);
const BAR = flag("--bar", 2);
const SCALE = flag("--scale", 1);
// --bar 2 plays film.html as written; another value stretches its timeline.
const LENGTH = flag("--length", 59) * BAR / 2;
// --sub 4 renders four moments per frame, which encode.swift blends into
// motion blur (a 180° shutter, like a film camera).
const SUB = flag("--sub", 1);
fs.mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({
  executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  args: ["--allow-file-access-from-files", "--autoplay-policy=no-user-gesture-required", "--hide-scrollbars"],
});
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: SCALE });
page.on("pageerror", (e) => console.error("page error:", e.message));
const here = path.dirname(fileURLToPath(import.meta.url));
await page.goto(pathToFileURL(path.join(here, "film.html")).href);
await page.evaluate(() => window.ready);
const stage = page.locator("#stage");

const frames = only ?? Array.from({ length: Math.round(LENGTH * fps) }, (_, i) => i / fps);
const [part, parts] = (process.argv.includes("--part") ? process.argv[process.argv.indexOf("--part") + 1] : "1/1").split("/").map(Number);
const first = Math.floor((frames.length * (part - 1)) / parts), last = Math.floor((frames.length * part) / parts);
const started = Date.now();
for (let i = first; i < last; i++) {
  for (let s = 0; s < SUB; s++) {
    const t = frames[i] + (SUB > 1 ? ((s + 0.5) / SUB - 0.5) * (0.5 / fps) : 0);
    await page.evaluate((x) => window.renderAt(x), t / (BAR / 2));
    const name = only ? `at-${frames[i]}.jpg` : `${String(i).padStart(5, "0")}${SUB > 1 ? `-${s}` : ""}.jpg`;
    await stage.screenshot({ path: path.join(OUT, name), type: "jpeg", quality: 93 });
  }
  if (!only && i % 150 === 0) console.log(`frame ${i}/${frames.length} (${((Date.now() - started) / 1000).toFixed(0)}s)`);
}
await browser.close();
console.log("done", frames.length, "frames");
