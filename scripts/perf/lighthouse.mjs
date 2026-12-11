#!/usr/bin/env node
/*
 * Lighthouse (mobile and desktop presets) for every main route, signed in as
 * the demo student. Uses Playwright's Chromium.
 *
 *   node scripts/perf/lighthouse.mjs --label before [--routes /today,/calendar]
 *
 * Writes perf-artifacts/<label>/lighthouse/<preset>/<route>.json (the
 * trimmed audit numbers) and lighthouse.json (one table).
 */
import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { readFileSync, rmSync } from "node:fs";
import { chromium } from "playwright";
import { BASE, OUT, session, ensureDir, save } from "./lib.mjs";

const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, all) => (a.startsWith("--") ? [...acc, [a.slice(2), all[i + 1] && !all[i + 1].startsWith("--") ? all[i + 1] : "1"]] : acc), []));
const LABEL = args.label ?? "before";
const ROUTES = (args.routes ?? "/today,/calendar,/inbox,/courses,/courses/:first,/rewards,/rewards?tab=shop,/rewards?tab=event,/projects,/grades,/notes,/more").split(",");
const PRESETS = (args.presets ?? "mobile,desktop").split(",");
const ROOT = ensureDir(OUT, LABEL, "lighthouse");
const { cookie } = session();
const slug = (r) => r.replace(/^\//, "").replace(/[/?=:&]+/g, "_") || "root";

let first = null;
async function resolve(r) {
  if (!r.includes(":first")) return r;
  if (!first) {
    const res = await fetch(`${BASE}/api/courses`, { headers: { cookie: `${cookie.name}=${cookie.value}` } });
    const data = await res.json();
    first = (Array.isArray(data) ? data : data.courses ?? [])[0]?.id;
  }
  return r.replace(":first", first);
}

const table = {};
for (const preset of PRESETS) {
  table[preset] = {};
  for (const r of ROUTES) {
    const url = BASE + (await resolve(r));
    const out = join(ensureDir(ROOT, preset), `${slug(r)}.report.json`);
    const flags = [
      "-y", "lighthouse@12.8.2", url,
      "--quiet", "--output=json", `--output-path=${out}`,
      `--chrome-path=${chromium.executablePath()}`,
      "--chrome-flags=--headless=new --no-first-run",
      `--extra-headers=${JSON.stringify({ Cookie: `${cookie.name}=${cookie.value}` })}`,
      "--only-categories=performance",
      ...(preset === "desktop" ? ["--preset=desktop"] : []),
    ];
    try {
      execFileSync("npx", flags, { stdio: "pipe", timeout: 180_000 });
      const rep = JSON.parse(readFileSync(out, "utf8"));
      const a = rep.audits;
      const v = (k) => (a[k]?.numericValue != null ? Math.round(a[k].numericValue * (k === "cumulative-layout-shift" ? 1000 : 1)) / (k === "cumulative-layout-shift" ? 1000 : 1) : null);
      const row = {
        score: Math.round((rep.categories.performance.score ?? 0) * 100),
        fcp: v("first-contentful-paint"),
        lcp: v("largest-contentful-paint"),
        tbt: v("total-blocking-time"),
        cls: v("cumulative-layout-shift"),
        si: v("speed-index"),
        tti: v("interactive"),
        jsKB: Math.round((a["resource-summary"]?.details?.items?.find((i) => i.resourceType === "script")?.transferSize ?? 0) / 1024),
        lcpElement: a["largest-contentful-paint-element"]?.details?.items?.[0]?.items?.[0]?.node?.snippet?.slice(0, 120) ?? null,
        shifts: (a["layout-shifts"]?.details?.items ?? []).slice(0, 5).map((i) => ({ score: Math.round(i.score * 1000) / 1000, node: i.node?.snippet?.slice(0, 100) })),
        unusedJsKB: Math.round((a["unused-javascript"]?.details?.overallSavingsBytes ?? 0) / 1024),
        bootupMs: v("bootup-time"),
        mainThreadMs: v("mainthread-work-breakdown"),
      };
      table[preset][r] = row;
      save(join(ROOT, preset, `${slug(r)}.json`), row);
      if (!args.keep) rmSync(out, { force: true });
      console.log(`${preset} ${r}: ${row.score} LCP ${row.lcp} TBT ${row.tbt} CLS ${row.cls}`);
    } catch (e) {
      table[preset][r] = { error: String(e.message ?? e).slice(0, 300) };
      console.log(`${preset} ${r}: error ${String(e.message ?? e).slice(0, 200)}`);
    }
    save(join(ROOT, "lighthouse.json"), table);
  }
}
