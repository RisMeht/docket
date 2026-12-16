/* Times the scanner's page pipeline (warp + desk trim + filter) on the real
 * sample photos in WebKit (Safari's engine) and Chromium, like the scan
 * worker runs it. Bundles src/lib/scan with esbuild.
 *   node scripts/perf/scan-timing.mjs [samplesDir] */
import { build } from "esbuild";
import { chromium, webkit } from "playwright";
import { readFileSync } from "node:fs";
const dir = process.argv[2] ?? "perf-artifacts/scan/samples";
const entry = `
import { warp, trimTable, flatSize } from "./src/lib/scan/geometry";
import { enhance } from "./src/lib/scan/enhance";
import { refineStill } from "./src/lib/scan/fit";
import { insetBy } from "./src/lib/scan/render";
window.runPage = async (url, quad) => {
  const img = new Image(); img.src = url; await img.decode();
  const c = document.createElement("canvas"); c.width = img.naturalWidth; c.height = img.naturalHeight;
  const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(img, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height);
  const res = {};
  let t = performance.now();
  const q = refineStill(d.data, d.width, d.height, quad);
  res.refine = performance.now() - t;
  const s = flatSize(q, 2600);
  for (const f of ["color", "bw", "gray"]) {
    t = performance.now();
    let p = warp({ data: d.data, width: d.width, height: d.height }, insetBy(q, s.w, s.h), s.w, s.h);
    p = trimTable(p);
    p = enhance(p, f);
    const mid = performance.now();
    const o = document.createElement("canvas"); o.width = p.width; o.height = p.height;
    o.getContext("2d").putImageData(new ImageData(p.data, p.width, p.height), 0, 0);
    await new Promise((r) => o.toBlob(r, "image/jpeg", 0.82));
    res[f] = { filter: mid - t, encode: performance.now() - mid };
  }
  return res;
};`;
const out = await build({ stdin: { contents: entry, resolveDir: ".", loader: "ts" }, bundle: true, write: false, format: "iife", alias: { "@": "./src" } });
const js = out.outputFiles[0].text;
const truth = JSON.parse(readFileSync(`${dir}/truth.json`, "utf8"));
const res = JSON.parse(readFileSync(`${dir}/results.json`, "utf8"));
for (const [name, type] of [["webkit", webkit], ["chromium", chromium]]) {
  const b = await type.launch();
  const p = await b.newPage();
  await p.route("http://t.local/**", (r) => { const u = new URL(r.request().url()).pathname; if (u === "/") return r.fulfill({ contentType: "text/html", body: "<!doctype html><body></body>" }); return r.fulfill({ body: readFileSync(`${dir}/${u.slice(1)}`), contentType: "image/jpeg" }); });
  await p.goto("http://t.local/");
  await p.addScriptTag({ content: js });
  const rows = [];
  for (const c of truth.cases) {
    const r = res.find((x) => x.name === c.name);
    const q = (r.mq ?? r.cq).map((pt) => ({ x: pt.x / r.k, y: pt.y / r.k }));
    rows.push({ name: c.name, ...(await p.evaluate(([u, q]) => window.runPage(u, q), [`/${c.file}`, q])) });
  }
  const avg = (f) => Math.round(rows.reduce((s, r) => s + f(r), 0) / rows.length);
  console.log(`${name}: refine ${avg((r) => r.refine)} ms; per page (warp+trim+filter / JPEG): color ${avg((r) => r.color.filter)}/${avg((r) => r.color.encode)}, bw ${avg((r) => r.bw.filter)}/${avg((r) => r.bw.encode)}, gray ${avg((r) => r.gray.filter)}/${avg((r) => r.gray.encode)} ms`);
  await b.close();
}
