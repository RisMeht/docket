#!/usr/bin/env node
/*
 * Frame strips: for a captured run, one PNG per load showing the page every
 * 100 ms for its first 3 s (the latest painted frame at each tick), so a
 * person (or Claude) can review a cold open frame by frame.
 *
 *   node scripts/perf/strips.mjs --label before [--profile desktop] [--route today] [--kind cold]
 *
 * Writes perf-artifacts/<label>/strips/<profile>__<route>__<kind>.png
 */
import { readdirSync, readFileSync, existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { chromium } from "playwright";
import { OUT, ensureDir } from "./lib.mjs";

const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, all) => (a.startsWith("--") ? [...acc, [a.slice(2), all[i + 1] && !all[i + 1].startsWith("--") ? all[i + 1] : "1"]] : acc), []));
const LABEL = args.label ?? "before";
const ROOT = join(OUT, LABEL);
const STEP = Number(args.step ?? 100);
const UNTIL = Number(args.until ?? 3000);
const outDir = ensureDir(ROOT, "strips");

const jobs = [];
for (const profile of readdirSync(ROOT).filter((d) => existsSync(join(ROOT, d, "loads")))) {
  if (args.profile && args.profile !== profile) continue;
  for (const route of readdirSync(join(ROOT, profile, "loads"))) {
    if (args.route && args.route !== route) continue;
    for (const kind of ["cold", "reload"]) {
      if (args.kind && args.kind !== kind) continue;
      const dir = join(ROOT, profile, "loads", route, "visual", kind);
      if (existsSync(join(dir, "frames.json"))) jobs.push({ profile, route, kind, dir });
    }
  }
}
// Flow steps too (navigation into a route, sheets), first 1.5 s.
if (args.flows) {
  for (const profile of readdirSync(ROOT).filter((d) => existsSync(join(ROOT, d, "flows")))) {
    if (args.profile && args.profile !== profile) continue;
    for (const step of readdirSync(join(ROOT, profile, "flows"))) {
      const dir = join(ROOT, profile, "flows", step);
      if (existsSync(join(dir, "frames.json"))) jobs.push({ profile, route: step, kind: "flow", dir, until: 1500, step: 50 });
    }
  }
}

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
for (const job of jobs) {
  const frames = JSON.parse(readFileSync(join(job.dir, "frames.json"), "utf8")).sort((a, b) => a.t - b.t);
  if (!frames.length) continue;
  const until = job.until ?? UNTIL;
  const step = job.step ?? STEP;
  const ticks = [];
  for (let t = 0; t <= until; t += step) {
    const f = [...frames].reverse().find((x) => x.t <= t);
    ticks.push({ t, f });
  }
  const phone = job.profile.startsWith("phone");
  const cols = phone ? 10 : 6;
  const w = phone ? 150 : 256;
  const cells = ticks
    .map(({ t, f }) => `<figure><div class="img">${f ? `<img src="data:image/${f.name.endsWith(".png") ? "png" : "jpeg"};base64,${readFileSync(resolve(job.dir, "frames", f.name)).toString("base64")}">` : ""}</div><figcaption>${t} ms${f && f.t !== t ? ` <i>(${f.t})</i>` : ""}</figcaption></figure>`)
    .join("");
  await page.setContent(`<!doctype html><style>
    body{margin:8px;font:12px -apple-system,system-ui;background:#111;color:#ddd}
    h1{font-size:14px;margin:0 0 6px}
    .g{display:grid;grid-template-columns:repeat(${cols},${w}px);gap:6px}
    figure{margin:0}.img{background:#000;border:1px solid #333}
    img{display:block;width:${w}px}
    figcaption{padding:2px 0} i{color:#888;font-style:normal}
  </style><h1>${LABEL} · ${job.profile} · ${job.route} · ${job.kind}</h1><div class="g">${cells}</div>`);
  await page.waitForLoadState("load");
  const file = join(outDir, `${job.profile}__${job.route}__${job.kind}.png`);
  await page.screenshot({ path: file, fullPage: true });
  console.log(file);
}
await browser.close();
