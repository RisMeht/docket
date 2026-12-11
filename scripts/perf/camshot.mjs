/*
 * Open a page at phone size with Chrome's fake camera (the homework video from
 * fake-camera.mjs), run a few steps, and save a screenshot after each one.
 * Used to compare scanner SDK demos and to check Docket's scanner flow.
 *
 *   node scripts/perf/camshot.mjs <url> <outName> '[{"click":"text=Start"},{"wait":3000},{"shot":"x"}]'
 *
 * Steps: {click: selector}, {wait: ms}, {shot: name}, {eval: js}, {tap: [x,y]},
 * {file: [selector, path]}, {video: true} (records the whole run).
 * Env: CAM (y4m path), W/H (viewport), UA ("iphone" | "android" | "desktop"),
 * DENY=1 (camera permission refused), STATE (storageState file for a signed-in run).
 */
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";

const [url, name = "run", stepsJson = "[]"] = process.argv.slice(2);
const steps = JSON.parse(stepsJson);
const cam = resolve(process.env.CAM ?? "perf-artifacts/scan/homework.y4m");
const out = `perf-artifacts/scan/${name}`;
mkdirSync(out, { recursive: true });

const UAS = {
  iphone: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
  android: "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
};
const ua = UAS[process.env.UA ?? "android"];
const W = Number(process.env.W ?? 390), H = Number(process.env.H ?? 844);
const mobile = (process.env.UA ?? "android") !== "desktop";

const browser = await chromium.launch({
  args: [
    ...(process.env.DENY ? [] : ["--use-fake-ui-for-media-stream"]),
    "--use-fake-device-for-media-stream",
    `--use-file-for-fake-video-capture=${cam}`,
  ],
});
const ctx = await browser.newContext({
  viewport: { width: W, height: H },
  deviceScaleFactor: mobile ? 2 : 1,
  isMobile: mobile,
  hasTouch: mobile,
  ...(mobile ? { userAgent: ua } : {}),
  permissions: process.env.DENY ? [] : ["camera"],
  recordVideo: steps.some((s) => s.video) ? { dir: out, size: { width: W, height: H } } : undefined,
  storageState: process.env.STATE || undefined,
});
const page = await ctx.newPage();
if (process.env.SLOW) await (await ctx.newCDPSession(page)).send("Emulation.setCPUThrottlingRate", { rate: Number(process.env.SLOW) });
page.on("console", (m) => { if (m.type() === "error" || process.env.LOG) console.log(`console ${m.type()}:`, m.text().slice(0, 300)); });
page.on("pageerror", (e) => console.log("pageerror:", String(e).slice(0, 200)));
const t0 = Date.now();
await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60000 });
let n = 0;
for (const s of steps) {
  try {
    if (s.click) await page.locator(s.click).first().click({ timeout: s.timeout ?? 15000 });
    if (s.tap) await page.mouse.click(s.tap[0], s.tap[1]);
    if (s.drag) { const [x1, y1, x2, y2] = s.drag; await page.mouse.move(x1, y1); await page.mouse.down(); for (let i = 1; i <= 8; i++) { await page.mouse.move(x1 + ((x2 - x1) * i) / 8, y1 + ((y2 - y1) * i) / 8); await page.waitForTimeout(16); } await page.mouse.up(); }
    if (s.key) await page.keyboard.press(s.key);
    if (s.wait) await page.waitForTimeout(s.wait);
    if (s.waitFor) await page.locator(s.waitFor).first().waitFor({ timeout: s.timeout ?? 20000 });
    if (s.eval) console.log("eval:", JSON.stringify(await page.evaluate(s.eval)).slice(0, 600));
    if (s.file) await page.locator(s.file[0]).first().setInputFiles(resolve(s.file[1]));
    if (s.shot) await page.screenshot({ path: `${out}/${String(++n).padStart(2, "0")}-${s.shot}.png` });
    if (s.log) console.log(`${((Date.now() - t0) / 1000).toFixed(1)}s ${s.log}`);
  } catch (e) {
    console.log("step failed:", JSON.stringify(s), String(e).slice(0, 1200));
    await page.screenshot({ path: `${out}/${String(++n).padStart(2, "0")}-failed.png` });
  }
}
await ctx.close();
await browser.close();
console.log("saved to", out);
