/**
 * Focused INP: the interactions people do most on Today (star, check off,
 * switch the list tab) and a page switch, each in a fresh page, repeated and
 * alternating the two builds so both see the same machine load.
 *
 *   node scripts/perf/inp.mjs [--before http://localhost:3009] [--after http://localhost:3010]
 *     [--profiles desktop,phone,phone-slow] [--runs 5] [--label inp]
 *
 * INP per run = the longest event duration (input delay + handler + paint)
 * of that one interaction, from the Event Timing API. The report shows the
 * median of the runs.
 */
import { chromium } from "playwright";
import { join } from "node:path";
import { OUT, ensureDir, newContext, save, sleep, throttle } from "./lib.mjs";

const args = Object.fromEntries(process.argv.slice(2).join(" ").split("--").filter(Boolean).map((a) => { const [k, ...v] = a.trim().split(" "); return [k, v.join(" ") || true]; }));
const SIDES = { before: args.before ?? "http://localhost:3009", after: args.after ?? "http://localhost:3010" };
const PROFILES = (args.profiles ?? "desktop,phone,phone-slow").split(",");
const RUNS = Number(args.runs ?? 5);
const LABEL = args.label ?? "inp";

const median = (xs) => { const v = xs.filter((x) => typeof x === "number").sort((a, b) => a - b); return v.length ? v[Math.floor((v.length - 1) / 2)] : null; };

/* Each returns a locator to click on a freshly loaded Today. */
const ACTIONS = {
  star: (page) => page.locator(".today-row").first().getByRole("button", { name: /^(Star|Unstar)$/ }).first(),
  // A demo task (no hand-in prompt); found by text so both builds match.
  check: (page) => page.locator(".today-row").filter({ hasText: "Seedtest task" }).first().getByRole("button", { name: "Mark as done" }).first(),
  tab_switch: (page) => page.locator("#today-list [role=tab]").filter({ hasText: /Next/ }).first(),
  nav_calendar: (page, profile) => (profile === "desktop" ? page.locator('aside a[href="/calendar"]').first() : page.locator("nav").getByText("Calendar", { exact: true }).last()),
};

async function once(browser, profile, base, action) {
  const ctx = await newContext(browser, profile, {});
  const page = await ctx.newPage();
  await throttle(page, profile);
  try {
    await page.goto(`${base}/today`, { waitUntil: "load", timeout: 60_000 });
    await sleep(profile === "phone-slow" ? 5000 : 3000);
    // Anything a first open might show (tips, sheets) out of the way.
    for (let i = 0; i < 3 && (await page.locator('[role=dialog]:visible, [role=menu]:visible').count()); i++) { await page.keyboard.press("Escape"); await sleep(300); }
    const target = ACTIONS[action](page, profile);
    await target.scrollIntoViewIfNeeded({ timeout: 5000 });
    await sleep(400);
    const mark = await page.evaluate(() => performance.now());
    await target.click({ timeout: 5000 });
    await sleep(profile === "phone-slow" ? 1500 : 900);
    const r = await page.evaluate((mark) => {
      const ev = (window.__perf?.events ?? []).filter((e) => e.t >= mark - 5);
      const lt = (window.__perf?.longtasks ?? []).filter((t) => t.t >= mark - 5);
      return { inp: ev.length ? Math.max(...ev.map((e) => e.d)) : null, longest: lt.length ? Math.max(...lt.map((t) => t.d)) : 0 };
    }, mark);
    await ctx.close();
    return r;
  } catch (e) {
    await ctx.close();
    return { error: String(e.message ?? e).split("\n")[0] };
  }
}

const browser = await chromium.launch();
const out = {};
for (const profile of PROFILES) {
  out[profile] = {};
  for (const action of Object.keys(ACTIONS)) {
    const runs = { before: [], after: [] };
    for (let i = 0; i < RUNS; i++) for (const side of i % 2 ? ["after", "before"] : ["before", "after"]) runs[side].push(await once(browser, profile, SIDES[side], action));
    const sum = (side) => ({ inp: median(runs[side].map((r) => r.inp)), longest: median(runs[side].map((r) => r.longest)), errors: runs[side].filter((r) => r.error).length, firstError: runs[side].find((r) => r.error)?.error });
    out[profile][action] = { before: sum("before"), after: sum("after"), runs };
    const f = (s) => `INP ${s.inp ?? "-"} longest ${s.longest ?? "-"}${s.errors ? ` (${s.errors} failed: ${s.firstError?.slice(0, 60)})` : ""}`;
    console.log(`${profile} ${action}: before ${f(out[profile][action].before)} | after ${f(out[profile][action].after)}`);
    save(join(ensureDir(OUT, LABEL), "inp.json"), out);
  }
}
await browser.close();
