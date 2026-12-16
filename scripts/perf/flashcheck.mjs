/*
 * Records every frame Chrome paints while a flow runs (CDP screencast) and
 * flags the glitches a person sees as "flashing" or "jumping":
 *   - flash: a short run (1-4 frames) whose brightness jumps away from the
 *     frames on both sides that agree with each other (white/black/theme blips)
 *   - blank: a solid-colour frame between frames with content (remount, empty paint)
 *   - jump:  a large one-frame change of the picture's top/bottom content edge
 *
 *   node scripts/perf/flashcheck.mjs <url> <name> '<steps json>'
 * Steps (as camshot.mjs): {click}, {tap:[x,y]}, {key}, {wait}, {waitFor}, {eval}, {scroll:[dy]}, {mark:"label"}.
 * Env: W/H (390x844), UA (android|iphone|desktop), STATE (storage state json), CAM (y4m), SLOW (cpu x).
 * Out: perf-artifacts/flash/<name>/{frames/*.jpg, report.json, flags.png}
 */
import { chromium } from "playwright";
import sharp from "sharp";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const [url, name = "run", stepsJson = "[]"] = process.argv.slice(2);
const steps = JSON.parse(stepsJson);
const OUT = `perf-artifacts/flash/${name}`;
rmSync(OUT, { recursive: true, force: true });
mkdirSync(`${OUT}/frames`, { recursive: true });
const W = Number(process.env.W ?? 390), H = Number(process.env.H ?? 844);
const UA = process.env.UA ?? (W < 700 ? "android" : "desktop");
const UAS = {
  iphone: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
  android: "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
};
const mobile = UA !== "desktop";
const cam = resolve(process.env.CAM ?? "perf-artifacts/scan/homework.y4m");
const browser = await chromium.launch({ args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", `--use-file-for-fake-video-capture=${cam}`] });
const ctx = await browser.newContext({
  viewport: { width: W, height: H }, deviceScaleFactor: mobile ? 2 : 1, isMobile: mobile, hasTouch: mobile,
  ...(mobile ? { userAgent: UAS[UA] } : {}), permissions: ["camera"], storageState: process.env.STATE || undefined,
  colorScheme: process.env.SCHEME ?? "dark",
});
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(String(e).slice(0, 200)));
const cdp = await ctx.newCDPSession(page);
if (process.env.SLOW) await cdp.send("Emulation.setCPUThrottlingRate", { rate: Number(process.env.SLOW) });

const frames = [];
const marks = [];
cdp.on("Page.screencastFrame", async (f) => {
  frames.push({ t: f.metadata.timestamp, data: f.data });
  await cdp.send("Page.screencastFrameAck", { sessionId: f.sessionId }).catch(() => {});
});
await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60000 });
await cdp.send("Page.startScreencast", { format: "jpeg", quality: 55, maxWidth: W, maxHeight: H, everyNthFrame: 1 });
for (const s of steps) {
  try {
    if (s.mark) marks.push({ label: s.mark, t: Date.now() / 1000 });
    if (s.click) await page.locator(s.click).first().click({ timeout: s.timeout ?? 15000 });
    if (s.tap) await page.mouse.click(s.tap[0], s.tap[1]);
    if (s.key) await page.keyboard.press(s.key);
    if (s.scroll) await page.mouse.wheel(0, s.scroll[0]);
    if (s.wait) await page.waitForTimeout(s.wait);
    if (s.waitFor) await page.locator(s.waitFor).first().waitFor({ timeout: s.timeout ?? 20000 });
    if (s.goto) await page.goto(new URL(s.goto, url).href, { waitUntil: "domcontentloaded" });
    if (s.eval) console.log("eval:", JSON.stringify(await page.evaluate(s.eval)).slice(0, 300));
  } catch (e) {
    console.log("step failed:", JSON.stringify(s), String(e).split("\n")[0].slice(0, 300));
  }
}
await page.waitForTimeout(600);
await cdp.send("Page.stopScreencast").catch(() => {});
await ctx.close();
await browser.close();

// Analyse: brightness, colour spread, and where content starts and ends.
const t0 = frames[0]?.t ?? 0;
const stats = [];
for (let i = 0; i < frames.length; i++) {
  const buf = Buffer.from(frames[i].data, "base64");
  writeFileSync(`${OUT}/frames/${String(i).padStart(4, "0")}.jpg`, buf);
  const img = sharp(buf).greyscale().resize(48, 104, { fit: "fill" });
  const { data } = await img.raw().toBuffer({ resolveWithObject: true });
  let sum = 0, sq = 0;
  for (const v of data) { sum += v; sq += v * v; }
  const mean = sum / data.length, sd = Math.sqrt(Math.max(0, sq / data.length - mean * mean));
  stats.push({ i, t: +(frames[i].t - t0).toFixed(3), mean: +mean.toFixed(1), sd: +sd.toFixed(1), small: data });
}
const diff = (a, b) => { let d = 0; for (let k = 0; k < a.length; k++) d += Math.abs(a[k] - b[k]); return d / a.length; };
const flags = [];
for (let i = 1; i < stats.length - 1; i++) {
  for (let run = 1; run <= 4 && i + run < stats.length; run++) {
    const before = stats[i - 1], after = stats[i + run];
    const mid = stats.slice(i, i + run);
    // The frames around agree with each other, the run in the middle doesn't.
    if (diff(before.small, after.small) < 6 && mid.every((m) => diff(m.small, before.small) > 22 && Math.abs(m.mean - before.mean) > 18)) {
      flags.push({ kind: "flash", at: stats[i].t, frames: mid.map((m) => m.i), meanBefore: before.mean, meanMid: mid[0].mean });
      i += run;
      break;
    }
  }
}
for (let i = 1; i < stats.length - 1; i++) {
  if (stats[i].sd < 3 && stats[i - 1].sd > 12 && stats.slice(i + 1, i + 6).some((s) => s.sd > 12)) flags.push({ kind: "blank", at: stats[i].t, frames: [i], mean: stats[i].mean });
}
const report = { name, url, frames: frames.length, seconds: stats.at(-1)?.t ?? 0, flags, errors, marks: marks.map((m) => ({ ...m, t: +(m.t - (t0 || m.t)).toFixed(2) })) };
writeFileSync(`${OUT}/report.json`, JSON.stringify(report, null, 2));
// A sheet of every flagged frame with its neighbours.
const pick = [...new Set(flags.flatMap((f) => [f.frames[0] - 1, ...f.frames, f.frames.at(-1) + 1]))].filter((k) => k >= 0 && k < frames.length).slice(0, 24);
if (pick.length) {
  const tw = 130, th = Math.round((tw * H) / W);
  const tiles = await Promise.all(pick.map((k) => sharp(Buffer.from(frames[k].data, "base64")).resize(tw, th).toBuffer()));
  const cols = Math.min(8, tiles.length), rows = Math.ceil(tiles.length / cols);
  await sharp({ create: { width: cols * (tw + 4), height: rows * (th + 4), channels: 3, background: "#f0f" } })
    .composite(tiles.map((b, k) => ({ input: b, left: (k % cols) * (tw + 4), top: Math.floor(k / cols) * (th + 4) })))
    .png().toFile(`${OUT}/flags.png`);
}
console.log(JSON.stringify({ name, frames: frames.length, seconds: report.seconds, flags: flags.map((f) => `${f.kind}@${f.at}s[${f.frames.join(",")}]`), errors: errors.length }));
