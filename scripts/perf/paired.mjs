/**
 * Paired before/after page loads: the two builds load the same route
 * alternately, in fresh contexts, N times each, and the medians are
 * compared. Interleaving keeps the comparison fair on a busy machine
 * (other apps, simulators), where back-to-back runs minutes apart aren't.
 *
 *   node scripts/perf/paired.mjs --before http://localhost:3009 --after http://localhost:3010 \
 *     [--profiles desktop,phone-slow] [--runs 5] [--routes /today,/calendar] [--label paired]
 *
 * "Settled" is when the page stops changing: the last frame in which any
 * landmark box appeared, moved, resized or faded (per-frame sampler),
 * i.e. when what you see is final. Before this pass FCP was early but the
 * page kept changing after it; the goal is FCP = LCP = settled.
 */
import { chromium } from "playwright";
import { join } from "node:path";
import { OUT, ensureDir, newContext, probe, save, sleep, throttle } from "./lib.mjs";
import { jumpsFrom } from "./jumps.mjs";

const args = Object.fromEntries(process.argv.slice(2).join(" ").split("--").filter(Boolean).map((a) => { const [k, ...v] = a.trim().split(" "); return [k, v.join(" ") || true]; }));
const SIDES = { before: args.before ?? "http://localhost:3009", after: args.after ?? "http://localhost:3010" };
const PROFILE_NAMES = (args.profiles ?? "desktop,phone-slow").split(",");
const RUNS = Number(args.runs ?? 5);
const LABEL = args.label ?? "paired";
const ROUTES = (args.routes ?? "/today,/calendar,/inbox,/courses,/courses/:first,/rewards,/rewards?tab=shop,/rewards?tab=event,/projects,/grades,/notes,/starred,/missing,/completed,/more,/settings").split(",");

const median = (xs) => {
  const v = xs.filter((x) => typeof x === "number" && !Number.isNaN(x)).sort((a, b) => a - b);
  if (!v.length) return null;
  const m = Math.floor(v.length / 2);
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
};

let firstCourse = null;
async function resolve(browser, route) {
  if (!route.includes(":first")) return route;
  if (!firstCourse) {
    const ctx = await newContext(browser, "desktop", {});
    const page = await ctx.newPage();
    await page.goto(`${SIDES.after}/courses`, { waitUntil: "load" });
    firstCourse = await page.evaluate(() => [...document.querySelectorAll('a[href^="/courses/"]')].map((a) => a.getAttribute("href")).find((h) => /^\/courses\/[^/?#]+$/.test(h)));
    await ctx.close();
  }
  return route.replace("/courses/:first", firstCourse ?? "/courses");
}

async function once(browser, profile, base, path) {
  const ctx = await newContext(browser, profile, { sample: true });
  const page = await ctx.newPage();
  await throttle(page, profile);
  try {
    await page.goto(`${base}${path}`, { waitUntil: "load", timeout: 60_000 });
  } catch (e) {
    await ctx.close();
    return { error: String(e.message ?? e).split("\n")[0] };
  }
  await sleep(profile === "phone-slow" ? 6000 : 3500);
  const p = await probe(page).catch(() => ({}));
  await ctx.close();
  const j = jumpsFrom(p.frames ?? [], p.theme ?? [], { until: 5000 });
  const ev = j.events ?? [];
  const lastChange = ev.length ? Math.max(...ev.map((e) => e.t1 ?? e.t)) : null;
  return {
    ttfb: p.ttfb, fcp: p.fcp, lcp: p.lcp, cls: p.cls ?? 0, jumps: ev.length,
    settled: Math.max(p.lcp ?? 0, lastChange ?? 0) || null,
    longest: p.longtasks?.length ? Math.max(...p.longtasks.map((t) => t.d)) : 0,
    api: p.api?.length ?? null, htmlKB: p.htmlBytes ? Math.round(p.htmlBytes / 1024) : null,
  };
}

const browser = await chromium.launch();
const out = {};
for (const profile of PROFILE_NAMES) {
  out[profile] = {};
  for (const route of ROUTES) {
    const path = await resolve(browser, route);
    const runs = { before: [], after: [] };
    for (let i = 0; i < RUNS; i++) {
      // Alternate which goes first, so neither side always gets the warmer slot.
      const order = i % 2 ? ["after", "before"] : ["before", "after"];
      for (const side of order) runs[side].push(await once(browser, profile, SIDES[side], path));
    }
    const sum = {};
    for (const side of ["before", "after"]) {
      const ok = runs[side].filter((r) => !r.error);
      sum[side] = Object.fromEntries(["ttfb", "fcp", "lcp", "settled", "cls", "jumps", "longest", "api", "htmlKB"].map((k) => [k, median(ok.map((r) => r[k]))]));
      sum[side].errors = runs[side].length - ok.length;
    }
    out[profile][route] = { ...sum, runs };
    const f = (s) => `TTFB ${Math.round(s.ttfb ?? 0)} FCP ${Math.round(s.fcp ?? 0)} LCP ${Math.round(s.lcp ?? 0)} settled ${Math.round(s.settled ?? 0)} CLS ${(s.cls ?? 0).toFixed(3)} jumps ${s.jumps}`;
    console.log(`${profile} ${route}\n  before: ${f(sum.before)}\n  after:  ${f(sum.after)}`);
    save(join(ensureDir(OUT, LABEL), "paired.json"), out);
  }
}
await browser.close();
