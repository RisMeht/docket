/*
 * Scanner stress test: N scans in a row of P pages each, with a fake camera,
 * sampling memory after every scan. Memory must stay flat (no growth per scan).
 *
 *   node scripts/perf/scan-stress.mjs                 Chromium, fake camera device (homework.y4m)
 *   ENGINE=webkit node scripts/perf/scan-stress.mjs   WebKit (Safari's engine), camera faked with a canvas stream
 *   SCANS=10 PAGES=5 BASE=http://localhost:3007 OUT=perf-artifacts/scan/stress
 *
 * Signs in with perf-artifacts/audit-login.json (the seeded local test student).
 * Memory: the sum of RSS of this browser's processes (from `ps`, matched on a
 * private profile folder) plus the page's JS heap where the engine reports it.
 */
import { chromium, webkit } from "playwright";
import { execSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { resolve, join } from "node:path";
import { tmpdir } from "node:os";

const ENGINE = process.env.ENGINE ?? "chromium";
const BASE = process.env.BASE ?? "http://localhost:3007";
const SCANS = Number(process.env.SCANS ?? 10), PAGES = Number(process.env.PAGES ?? 5);
const OUT = process.env.OUT ?? `perf-artifacts/scan/stress-${ENGINE}`;
mkdirSync(OUT, { recursive: true });
const cam = resolve(process.env.CAM ?? "perf-artifacts/scan/homework.y4m");
const login = JSON.parse(readFileSync("perf-artifacts/audit-login.json", "utf8"));
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";
const ANDROID = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";

const profile = mkdtempSync(join(tmpdir(), `docket-stress-${ENGINE}-`));
const common = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true };
let ctx, rootPid = 0, server = null;
if (ENGINE === "webkit") {
  server = await webkit.launchServer();
  rootPid = server.process().pid;
  const browser = await webkit.connect(server.wsEndpoint());
  ctx = await browser.newContext({ ...common, userAgent: IPHONE });
  // Safari has no fake camera switch: getUserMedia returns a 1920x1440
  // canvas stream of the homework page (drawn with a little shake, like a hand).
  const png = readFileSync("perf-artifacts/scan/homework.png").toString("base64");
  await ctx.addInitScript(({ png }) => {
    const img = new Image();
    img.src = `data:image/png;base64,${png}`;
    const c = document.createElement("canvas");
    c.width = 1440; c.height = 1920;
    const g = c.getContext("2d");
    let f = 0;
    const draw = () => {
      f++;
      g.fillStyle = "#4a3020"; g.fillRect(0, 0, c.width, c.height);
      const shake = f % 90 < 15 ? Math.sin(f) * 10 : 0;
      if (img.complete) g.drawImage(img, shake, shake * 0.7, c.width, c.height);
      requestAnimationFrame(draw);
    };
    draw();
    const fake = async () => {
      const s = c.captureStream(30);
      const t = s.getVideoTracks()[0];
      t.getCapabilities = () => ({ width: { max: 1440 }, height: { max: 1920 } });
      return s;
    };
    Object.defineProperty(navigator, "mediaDevices", { value: { getUserMedia: fake, enumerateDevices: async () => [] }, configurable: true });
  }, { png });
} else {
  ctx = await chromium.launchPersistentContext(profile, {
    ...common, isMobile: true, userAgent: ANDROID, permissions: ["camera"],
    args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", `--use-file-for-fake-video-capture=${cam}`],
  });
}

// This browser's processes: the one started with our private profile folder,
// and everything under it.
const rss = () => {
  try {
    const rows = execSync("ps -axo pid=,ppid=,rss=,command=", { encoding: "utf8", maxBuffer: 64 << 20 }).split("\n").map((l) => {
      const m = l.trim().match(/^(\d+)\s+(\d+)\s+(\d+)\s+(.*)$/);
      return m ? { pid: +m[1], ppid: +m[2], rss: +m[3], cmd: m[4] } : null;
    }).filter(Boolean);
    // WebKit's page processes are started by launchd (XPC), not by the browser: match them by path.
    const mine = new Set(rows.filter((r) => r.pid === rootPid || r.cmd.includes(profile) || (ENGINE === "webkit" && /ms-playwright\/webkit/.test(r.cmd))).map((r) => r.pid));
    if (!rss.shown) { rss.shown = true; console.log("measuring", rows.filter((r) => mine.has(r.pid)).map((r) => `${r.pid} ${r.cmd.slice(-60)}`)); }
    for (let grew = true; grew;) { grew = false; for (const r of rows) if (!mine.has(r.pid) && mine.has(r.ppid)) { mine.add(r.pid); grew = true; } }
    return rows.filter((r) => mine.has(r.pid)).reduce((s, r) => s + r.rss, 0) / 1024;
  } catch { return -1; }
};

const page = ctx.pages()[0] ?? await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(String(e).slice(0, 300)));
page.on("console", (m) => { if (m.type() === "error") errors.push(m.text().slice(0, 300)); });
const res = await page.request.post(`${BASE}/api/auth/login`, { data: login });
if (!res.ok()) throw new Error(`login ${res.status()}`);
await page.goto(`${BASE}/scans`, { waitUntil: "domcontentloaded" });
await page.evaluate(() => { for (const k of ["docket-tour-seen", "docket-missing-tip-seen", "docket-install-dismissed"]) localStorage.setItem(k, "1"); });
await page.reload({ waitUntil: "domcontentloaded" });
await page.waitForTimeout(2500);
// The seeded student's Canvas key is stale: close the reconnect sheet if it opens.
for (let i = 0; i < 2; i++) { await page.keyboard.press("Escape"); await page.waitForTimeout(400); }
await page.screenshot({ path: `${OUT}/start.png` });
const heap = async () => page.evaluate(() => (performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null)).catch(() => null);

const rows = [];
const t0 = Date.now();
rows.push({ scan: 0, rssMB: Math.round(rss()), heapMB: await heap(), ms: 0 });
console.log("baseline", rows[0]);
for (let s = 1; s <= SCANS; s++) {
  const ts = Date.now();
  await page.getByRole("button", { name: /^Scan( something)?$/ }).first().click();
  await page.locator("[data-scan-ui] video").waitFor({ timeout: 20000 });
  // A fresh scan each time ("Start over" if an old one is offered).
  const startOver = page.getByRole("button", { name: "Start over" });
  if (await startOver.isVisible().catch(() => false)) await startOver.click();
  await page.getByRole("radio", { name: "Manual" }).click();
  await page.waitForFunction(() => { const v = document.querySelector("[data-scan-ui] video"); return v && v.videoWidth > 0; }, null, { timeout: 20000 });
  for (let p = 0; p < PAGES; p++) {
    await page.getByRole("button", { name: "Scan this page" }).click();
    await page.waitForFunction((n) => document.querySelector(`[aria-label^="Review ${n} "]`), p + 1, { timeout: 20000 });
    await page.waitForTimeout(350);
  }
  await page.getByRole("button", { name: /^Done/ }).click();
  await page.getByRole("button", { name: /^Save$|^\d+ of \d+$/ }).first().waitFor({ timeout: 10000 });
  if (s === 1) await page.screenshot({ path: `${OUT}/review.png` });
  // Save at once, while pages may still be in the works.
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await page.getByText("Your scan", { exact: true }).waitFor({ timeout: 90000 });
  const info = await page.locator("[role=dialog]").last().innerText().catch(() => "");
  if (s === 1) await page.screenshot({ path: `${OUT}/saved.png` });
  await page.keyboard.press("Escape");
  await page.waitForTimeout(1200);
  const row = { scan: s, rssMB: Math.round(rss()), heapMB: await heap(), ms: Date.now() - ts, pages: (info.match(/(\d+) pages?/) ?? [])[1] ?? "?" };
  rows.push(row);
  console.log(row);
}
// Let everything settle, then a last sample.
await page.waitForTimeout(4000);
rows.push({ scan: "settled", rssMB: Math.round(rss()), heapMB: await heap(), ms: Date.now() - t0 });
console.log(rows.at(-1));
writeFileSync(`${OUT}/memory.json`, JSON.stringify({ engine: ENGINE, scans: SCANS, pages: PAGES, rows, errors }, null, 2));
console.log("errors:", errors.length ? errors.slice(0, 10) : "none");
await ctx.close();
await server?.close();
