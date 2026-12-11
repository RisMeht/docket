/* Scores lib/scan/fit on the detectors' guesses saved by scan-bench.mjs.
 * npx tsx scripts/perf/scan-bench-fit.mts <benchDir> */
import sharp from "sharp";
import { readFileSync } from "node:fs";
import { pick, refine, support, toGray } from "../../src/lib/scan/fit";
import type { Quad } from "../../src/lib/scan/geometry";

const dir = process.argv[2] ?? "perf-artifacts/scan/bench";
const truth = JSON.parse(readFileSync(`${dir}/truth.json`, "utf8"));
const res = JSON.parse(readFileSync(`${dir}/results.json`, "utf8"));
const err = (q: Quad | null, t: Quad) => { if (!q) return 1; const d = Math.hypot(t[2].x - t[0].x, t[2].y - t[0].y); return Math.max(...q.map((p, i) => Math.hypot(p.x - t[i].x, p.y - t[i].y))) / d; };
const up = (q: Quad | null, k: number) => q && (q.map((p) => ({ x: p.x / k, y: p.y / k })) as Quad);
let okPick = 0, okMl = 0, okCl = 0, ms = 0;
for (const r of res) {
  const c = truth.cases.find((x: { name: string }) => x.name === r.name);
  const img = sharp(`${dir}/${c.file}`);
  const m = await img.metadata();
  const w = Math.round(m.width! * r.k), h = Math.round(m.height! * r.k);
  const { data } = await img.resize(w, h).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const g = toGray(data, w, h);
  const t0 = performance.now();
  const p = pick(g, [r.mq, r.cq]);
  ms += performance.now() - t0;
  const e = err(up(p?.quad ?? null, r.k), c.quad), em = err(up(r.mq && refine(g, r.mq), r.k), c.quad), ec = err(up(r.cq && refine(g, r.cq), r.k), c.quad);
  okPick += +(e < 0.03); okMl += +(em < 0.03); okCl += +(ec < 0.03);
  const sm = r.mq ? support(g, refine(g, r.mq)).toFixed(2) : "-", sc = r.cq ? support(g, refine(g, r.cq)).toFixed(2) : "-";
  console.log(r.name.padEnd(22), `pick ${e < 0.03 ? "ok  " : "MISS"} ${(e * 100).toFixed(1)}% s=${p?.score.toFixed(2)}`.padEnd(26), `ml+ ${(em * 100).toFixed(1)}% s=${sm}`.padEnd(20), `cl+ ${(ec * 100).toFixed(1)}% s=${sc}`);
}
console.log(`pick ${okPick}/${res.length}, refined ml ${okMl}, refined classic ${okCl}; ${(ms / res.length).toFixed(1)} ms per photo in node`);
