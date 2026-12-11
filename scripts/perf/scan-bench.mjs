/* Scores the scanner's page detectors on the test photos from
 * scan-bench-images.mts, in Chrome slowed down like a phone.
 * node scripts/perf/scan-bench.mjs <benchDir> [cpuSlowdown=4]
 * A detection counts when every corner is within 3% of the page's diagonal.
 */
import { chromium } from "playwright";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve, extname } from "node:path";

const dir = resolve(process.argv[2] ?? "perf-artifacts/scan/bench");
const slow = Number(process.argv[3] ?? 4);
const root = resolve(".");
const truth = JSON.parse(readFileSync(`${dir}/truth.json`, "utf8"));
const types = { ".js": "text/javascript", ".mjs": "text/javascript", ".wasm": "application/wasm", ".jpg": "image/jpeg", ".ort": "application/octet-stream", ".html": "text/html" };

const browser = await chromium.launch();
const page = await browser.newPage();
await page.route("http://bench.local/**", (route) => {
  const p = new URL(route.request().url()).pathname;
  let file;
  if (p === "/") return route.fulfill({ contentType: "text/html", body: "<!doctype html><body></body>" });
  if (p.startsWith("/scanic/")) file = `${root}/node_modules/scanic/dist/${p.slice(8)}`;
  else if (p.startsWith("/vendor/")) file = `${root}/public${p}`;
  else if (p.startsWith("/img/")) file = `${dir}/${p.slice(5)}`;
  else if (p.startsWith("/src/")) file = `${root}/${p.slice(1)}`;
  try { return route.fulfill({ body: readFileSync(file), contentType: types[extname(file)] ?? "application/octet-stream" }); }
  catch { return route.fulfill({ status: 404, body: "" }); }
});
page.on("console", (m) => process.env.LOG && console.log("page:", m.text()));
await page.goto("http://bench.local/");
const cdp = await page.context().newCDPSession(page);
await cdp.send("Emulation.setCPUThrottlingRate", { rate: slow });

const res = await page.evaluate(async ({ cases, extra }) => {
  const scanic = await import("/scanic/scanic.js");
  const ml = await import("/vendor/scanic-ml/scanic-mlDetector.js");
  const ML = { assetBaseUrl: "/vendor/scanic-ml/", modelFetchTimeoutMs: 20000 };
  const t0 = performance.now(); await ml.initializeMl(ML); const mlInit = performance.now() - t0;
  const live = new scanic.Scanner({ mode: "detect", maxProcessingDimension: 480 }); await live.initialize();
  const quad = (c) => c && [c.topLeft, c.topRight, c.bottomRight, c.bottomLeft].map((p) => ({ x: p.x, y: p.y }));
  const err = (q, t) => { if (!q) return 1; const d = Math.hypot(t[2].x - t[0].x, t[2].y - t[0].y); return Math.max(...q.map((p, i) => Math.hypot(p.x - t[i].x, p.y - t[i].y))) / d; };
  const out = [];
  for (const c of cases) {
    const img = new Image(); img.src = `/img/${c.file}`; await img.decode();
    const small = document.createElement("canvas"); const k = 480 / Math.max(img.width, img.height);
    small.width = Math.round(img.width * k); small.height = Math.round(img.height * k);
    small.getContext("2d").drawImage(img, 0, 0, small.width, small.height);
    const up = (q) => q && q.map((p) => ({ x: p.x / k, y: p.y / k }));
    let t = performance.now();
    const r1 = await live.scan(small, { mode: "detect", maxProcessingDimension: 480, minDetectionConfidence: 0.45 });
    const classicMs = performance.now() - t;
    t = performance.now();
    const r2 = await ml.detectDocumentMl(small, { ...ML, minScore: 0 });
    const mlMs = performance.now() - t;
    const row = { name: c.name, k, cq: r1.success ? quad(r1.corners) : null, mq: quad(r2.corners), classic: err(r1.success ? up(quad(r1.corners)) : null, c.quad), classicMs, ml: err(up(quad(r2.corners)), c.quad), mlScore: r2.score, mlMs };
    if (extra) Object.assign(row, await extra(small, k, c.quad, err));
    out.push(row);
  }
  return { mlInit, out };
}, { cases: truth.cases, extra: null });

const ok = (e) => e < 0.03;
const pad = (s, n) => String(s).padEnd(n);
console.log(`CPU ${slow}x slower. ML model load ${res.mlInit.toFixed(0)} ms`);
console.log(pad("photo", 22), pad("classic", 16), pad("ml", 22));
for (const r of res.out) console.log(pad(r.name, 22), pad(`${ok(r.classic) ? "ok " : "MISS"} ${(r.classic * 100).toFixed(1)}% ${r.classicMs.toFixed(0)}ms`, 16), pad(`${ok(r.ml) ? "ok " : "MISS"} ${(r.ml * 100).toFixed(1)}% s=${(r.mlScore ?? 0).toFixed(2)} ${r.mlMs.toFixed(0)}ms`, 22));
const n = res.out.length, avg = (f) => (res.out.reduce((s, r) => s + f(r), 0) / n).toFixed(0);
console.log(`found: classic ${res.out.filter((r) => ok(r.classic)).length}/${n} (avg ${avg((r) => r.classicMs)} ms), ml ${res.out.filter((r) => ok(r.ml)).length}/${n} (avg ${avg((r) => r.mlMs)} ms)`);
writeFileSync(`${dir}/results.json`, JSON.stringify(res.out));
await browser.close();
