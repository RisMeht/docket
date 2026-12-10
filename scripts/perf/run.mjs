#!/usr/bin/env node
/*
 * Recordings, frame captures, traces and web vitals for Docket's main flows.
 *
 *   npx tsx scripts/perf/seed.ts                      # demo student (seedtest-perf)
 *   PERF_BASE=http://localhost:3009 node scripts/perf/run.mjs --label before
 *   node scripts/perf/run.mjs --label after --profiles desktop,phone --only loads
 *
 * For every profile (desktop 1440x900, phone 390x844, phone-slow = phone
 * with 4x CPU throttle + Fast 4G):
 *   loads:   cold open (fresh context) and reload of every route, twice:
 *            a visual pass (video, CDP screencast frames, per-frame layout
 *            sampler -> jumps) and a metrics pass (Chrome trace + vitals).
 *   flows:   one warm session: navigation into each route, scrolling each
 *            page, Today's tabs, star and check, sheets and menus, New task
 *            from the keyboard, swiping a row (phone), Ask.
 * Everything lands in perf-artifacts/<label>/<profile>/... and a summary
 * in perf-artifacts/<label>/summary.json. Then run scripts/perf/report.mjs.
 */
import { join } from "node:path";
import { rmSync, existsSync } from "node:fs";
import { BASE, OUT, PROFILES, launch, newContext, throttle, startScreencast, probe, analyzeTrace, TRACE_CATEGORIES, ensureDir, save, sleep } from "./lib.mjs";
import { jumpsFrom } from "./jumps.mjs";

const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, a, i, all) => (a.startsWith("--") ? [...acc, [a.slice(2), all[i + 1] && !all[i + 1].startsWith("--") ? all[i + 1] : "1"]] : acc), [])
);
const LABEL = args.label ?? "before";
const PROFILE_NAMES = (args.profiles ?? "desktop,phone,phone-slow").split(",");
const ONLY = args.only ?? "all"; // loads | flows | all
const ROUTE_FILTER = args.routes ? args.routes.split(",") : null;
const ROOT = ensureDir(OUT, LABEL);

/** Main routes. The class page is filled in with the demo student's first class. */
const ROUTES = [
  "/today", "/calendar", "/inbox", "/courses", "/courses/:first", "/rewards", "/rewards?tab=shop", "/rewards?tab=event",
  "/projects", "/grades", "/notes", "/starred", "/missing", "/completed", "/more", "/settings",
];
/** On the throttled phone only the routes people open most (each run is slow). */
const SLOW_ROUTES = ["/today", "/calendar", "/inbox", "/courses/:first", "/rewards?tab=shop", "/rewards?tab=event", "/projects", "/more"];
const slug = (r) => r.replace(/^\//, "").replace(/[/?=:&]+/g, "_") || "root";

let firstCourse = null;
async function resolveRoute(page, r) {
  if (!r.includes(":first")) return r;
  if (!firstCourse) {
    const res = await page.request.get(`${BASE}/api/courses`);
    const data = await res.json();
    const list = Array.isArray(data) ? data : data.courses ?? [];
    firstCourse = list.find((c) => c.isActive !== false)?.id ?? list[0]?.id;
  }
  return r.replace(":first", firstCourse);
}

async function settle(page, ms = 4000) {
  await page.waitForLoadState("load").catch(() => {});
  await sleep(ms);
}

/* ---------------- loads ---------------- */

async function loadPass(browser, profile, route, { visual }) {
  const dir = ensureDir(ROOT, profile, "loads", slug(route), visual ? "visual" : "metrics");
  const videoDir = visual ? ensureDir(dir, "video") : null;
  const ctx = await newContext(browser, profile, { video: videoDir, sample: visual });
  const page = await ctx.newPage();
  const consoleErrors = [];
  page.on("console", (m) => { if (m.type() === "error" || /hydrat/i.test(m.text())) consoleErrors.push(m.text().slice(0, 300)); });
  page.on("pageerror", (e) => consoleErrors.push(`pageerror: ${String(e.message).slice(0, 300)}`));
  const url = BASE + (await resolveRoute(page, route));
  await throttle(page, profile);
  const result = {};
  for (const kind of ["cold", "reload"]) {
    const kdir = ensureDir(dir, kind);
    const t0 = { value: Date.now() };
    let cast = null;
    if (visual) {
      const fdir = ensureDir(kdir, "frames");
      rmSync(fdir, { recursive: true, force: true });
      ensureDir(fdir);
      cast = await startScreencast(page, fdir, t0);
    } else {
      await browser.startTracing(page, { path: join(kdir, "trace.json"), screenshots: false, categories: TRACE_CATEGORIES });
    }
    t0.value = Date.now();
    try {
      if (kind === "cold") await page.goto(url, { waitUntil: "commit", timeout: 60_000 });
      else await page.reload({ waitUntil: "commit", timeout: 60_000 });
    } catch (e) {
      result[kind] = { error: String(e.message ?? e) };
      continue;
    }
    await settle(page, PROFILES[profile].cpu ? 7000 : 4500);
    const p = await probe(page).catch((e) => ({ error: String(e) }));
    if (visual) {
      await cast.stop();
      save(join(kdir, "frames.json"), cast.frames);
      save(join(kdir, "sampler.json"), { frames: p.frames, theme: p.theme });
      const j = jumpsFrom(p.frames ?? [], p.theme ?? [], { until: 3000 });
      save(join(kdir, "jumps.json"), j);
      result[kind] = { jumps: j.summary, cls: p.cls, shifts: p.shifts, fcp: p.fcp, lcp: p.lcp };
    } else {
      await browser.stopTracing();
      const trace = analyzeTrace(join(kdir, "trace.json"));
      // Traces are big: keep only the analysis.
      if (!args.keepTraces) rmSync(join(kdir, "trace.json"), { force: true });
      delete p.frames;
      delete p.theme;
      result[kind] = { ...p, trace };
    }
    result[kind].consoleErrors = consoleErrors.splice(0);
    save(join(kdir, "result.json"), result[kind]);
  }
  await page.close();
  await ctx.close();
  return result;
}

/* ---------------- flows ---------------- */

/** One step of a warm session: screencast + sampler + trace + event timing around `fn`. */
async function step(page, profile, name, fn, { wait = 1500 } = {}) {
  const dir = ensureDir(ROOT, profile, "flows", name);
  rmSync(join(dir, "frames"), { recursive: true, force: true });
  const fdir = ensureDir(dir, "frames");
  await page.evaluate(() => {
    const P = window.__perf;
    if (!P) return;
    P.events = []; P.longtasks = []; P.frames = []; P.shifts = []; P.cls = 0; P.theme = [];
    window.__perfStepAt = performance.now();
  }).catch(() => {});
  const t0 = { value: Date.now() };
  const cast = await startScreencast(page, fdir, t0);
  await page.context().browser().startTracing(page, { path: join(dir, "trace.json"), categories: TRACE_CATEGORIES });
  t0.value = Date.now();
  let error = null;
  try {
    await fn();
  } catch (e) {
    error = String(e.message ?? e).split("\n")[0];
  }
  await sleep(wait);
  await page.context().browser().stopTracing();
  await cast.stop();
  const p = await probe(page).catch(() => ({}));
  const trace = analyzeTrace(join(dir, "trace.json"));
  if (!args.keepTraces) rmSync(join(dir, "trace.json"), { force: true });
  // INP for the step: the slowest interaction.
  const byId = new Map();
  for (const e of p.events ?? []) if (!byId.has(e.id) || byId.get(e.id).d < e.d) byId.set(e.id, e);
  const interactions = [...byId.values()].sort((a, b) => b.d - a.d);
  const res = { name, error, inp: interactions[0]?.d ?? null, interactions: interactions.slice(0, 5), cls: p.cls, shifts: p.shifts, longtasks: p.longtasks, trace, frames: cast.frames.length, api: p.api?.filter((a) => a.start > 0).length };
  save(join(dir, "result.json"), res);
  save(join(dir, "frames.json"), cast.frames);
  return res;
}

async function clickNav(page, profile, href) {
  if (profile === "desktop") {
    const link = page.locator(`aside a[href="${href}"]`).first();
    if (await link.count()) {
      await link.hover().catch(() => {});
      await sleep(60);
      await link.click();
      return "sidebar";
    }
  } else {
    const tab = page.locator(`nav[aria-label="Main"] a[href="${href}"]`).first();
    if (await tab.count()) {
      await tab.tap().catch(() => tab.click());
      return "tabbar";
    }
  }
  // Not in the nav: an in-app link, the way a student would follow one.
  const ok = await page.evaluate((h) => {
    const a = document.createElement("a");
    a.href = h;
    a.textContent = "go";
    a.style.cssText = "position:fixed;left:0;top:0;opacity:0.01;z-index:99999";
    a.id = "__perf_link";
    document.body.appendChild(a);
    return true;
  }, href);
  // A plain <a> would be a full page load; use Next's router instead.
  await page.evaluate((h) => {
    document.getElementById("__perf_link")?.remove();
    const r = window.next?.router;
    if (r) r.push(h);
    else location.href = h;
  }, href);
  return ok ? "router" : "location";
}

async function waitRoute(page, path) {
  await page.waitForURL((u) => (u.pathname + u.search).startsWith(path.split("?")[0]), { timeout: 20_000 }).catch(() => {});
}

async function scrollMain(page, profile) {
  const box = await page.evaluate(() => {
    const m = document.querySelector("main");
    if (!m) return null;
    const r = m.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + Math.min(r.height / 2, 400), max: m.scrollHeight - m.clientHeight };
  });
  if (!box || box.max < 50) return "short";
  if (profile === "desktop") {
    await page.mouse.move(box.x, box.y);
    for (let i = 0; i < 14; i++) { await page.mouse.wheel(0, 220); await sleep(50); }
    for (let i = 0; i < 14; i++) { await page.mouse.wheel(0, -220); await sleep(50); }
  } else {
    const cdp = await page.context().newCDPSession(page);
    for (const dir of [-1, 1, -1]) {
      await cdp.send("Input.synthesizeScrollGesture", { x: Math.round(box.x), y: Math.round(box.y), yDistance: dir * 600, speed: 1600, gestureSourceType: "touch", repeatCount: 1 });
    }
    await cdp.detach().catch(() => {});
  }
  return "scrolled";
}

async function flows(browser, profile) {
  const ctx = await newContext(browser, profile, { video: ensureDir(ROOT, profile, "flows", "_video") });
  const page = await ctx.newPage();
  await throttle(page, profile);
  const results = [];
  // Close whatever a previous step left open (a menu, a sheet), so one
  // failed step can't block the clicks of every step after it.
  const reset = async () => {
    for (let i = 0; i < 3; i++) {
      const open = await page.locator("[role=dialog], [role=menu], [data-radix-popper-content-wrapper]").count().catch(() => 0);
      if (!open) break;
      await page.keyboard.press("Escape").catch(() => {});
      await sleep(250);
    }
    await page.evaluate(() => (document.activeElement instanceof HTMLElement ? document.activeElement.blur() : null)).catch(() => {});
  };
  const run = async (name, fn, opts) => {
    await reset();
    const r = await step(page, profile, name, fn, opts);
    results.push(r);
    console.log(`  ${profile} ${name}: INP ${r.inp ?? "-"} ms, CLS ${(r.cls ?? 0).toFixed(3)}, long ${r.trace.longestTaskMs} ms, dropped ${r.trace.droppedPct ?? "-"}%${r.error ? ` (${r.error})` : ""}`);
  };
  await page.goto(`${BASE}/today`, { waitUntil: "load" });
  await settle(page, 3000);
  // Turn the sampler on for the rest of the session.
  // The per-frame box sampler reads layout every frame, which would inflate
  // INP and main-thread numbers: off for interactions unless asked for
  // (--sampleFlows). Jumps during flows come from the screencast frames.
  if (args.sampleFlows) await page.evaluate(() => { window.__perfSample = true; window.__perfSampleForever = true; });

  // Warm navigation into each route, then scroll it.
  const routes = profile === "phone-slow" ? SLOW_ROUTES : ROUTES;
  for (const r of routes.filter((x) => x !== "/today")) {
    if (ROUTE_FILTER && !ROUTE_FILTER.includes(r)) continue;
    const path = await resolveRoute(page, r);
    await run(`nav_${slug(r)}`, async () => {
      await clickNav(page, profile, path);
      await waitRoute(page, path);
    }, { wait: 2000 });
    await run(`scroll_${slug(r)}`, () => scrollMain(page, profile), { wait: 600 });
  }
  // Back to Today for Today's interactions.
  await run("nav_today", async () => { await clickNav(page, profile, "/today"); await waitRoute(page, "/today"); }, { wait: 2000 });
  await run("scroll_today", () => scrollMain(page, profile), { wait: 600 });

  // Today's list tabs.
  await run("today_tabs", async () => {
    for (const name of ["Next", "All", "Missing", "Done", "Week"]) {
      const t = page.getByRole("tab", { name: new RegExp(`^${name}|${name === "Week" ? "This week" : name === "Next" ? "Next week" : name === "All" ? "Everything" : name}`) }).first();
      await t.click({ timeout: 3000 });
      await sleep(350);
    }
  });

  // Star then unstar; check off then undo (keeps the demo data the same).
  await run("star", async () => {
    const row = page.locator(".today-row").first();
    const star = row.locator('button[aria-label*="tar" i]').first();
    await star.click({ timeout: 3000 });
    await sleep(700);
    await star.click({ timeout: 3000 });
  });
  await run("check", async () => {
    // Check one off, then put it back with the toast's Undo.
    const row = page.locator(".today-row").first();
    await row.getByRole("button", { name: "Mark as done" }).first().click({ timeout: 3000 });
    await sleep(900);
    await page.getByRole("button", { name: /^undo$/i }).first().click({ timeout: 2000 }).catch(() => {});
  }, { wait: 2500 });

  // Sheets and menus.
  await run("open_assignment", async () => {
    // The row's title (left part of the row, clear of its buttons).
    const b = await page.locator(".today-row").first().boundingBox();
    if (!b) throw new Error("no row");
    if (profile === "desktop") await page.mouse.click(b.x + b.width * 0.3, b.y + b.height * 0.35);
    else await page.touchscreen.tap(b.x + b.width * 0.3, b.y + b.height * 0.35);
    await page.waitForSelector("[role=dialog]", { timeout: 5000 });
    await sleep(900);
    await page.keyboard.press("Escape");
  });
  await run("new_task_keyboard", async () => {
    if (profile === "desktop") await page.keyboard.press("n");
    else await page.locator('nav[aria-label="Main"] button[aria-label="New task"]').tap();
    await page.waitForSelector("[role=dialog] input, [role=dialog] textarea", { timeout: 5000 });
    await page.keyboard.type("Seedtest perf task", { delay: 30 });
    await sleep(300);
    await page.keyboard.press("Escape");
    await sleep(300);
    // A draft-keeping confirm may appear; close anything left.
    await page.keyboard.press("Escape").catch(() => {});
  });
  await run("customize_today", async () => {
    await page.getByRole("button", { name: "Customize Today" }).first().click({ timeout: 3000 });
    await page.waitForSelector("[role=dialog]", { timeout: 5000 });
    await sleep(700);
    await page.keyboard.press("Escape");
  });
  await run("today_tools_menu", async () => {
    await page.getByRole("button", { name: "Today tools" }).first().click({ timeout: 3000 });
    await sleep(500);
    await page.keyboard.press("Escape");
  });
  await run("account_menu", async () => {
    await page.getByRole("button", { name: "Your account" }).first().click({ timeout: 3000 });
    await sleep(500);
    await page.keyboard.press("Escape");
  });
  if (profile !== "desktop") {
    await run("swipe_row", async () => {
      const b = await page.locator(".today-row").first().boundingBox();
      if (!b) throw new Error("no row");
      const cdp = await page.context().newCDPSession(page);
      const y = Math.round(b.y + b.height / 2);
      const pts = [b.x + b.width * 0.8, b.x + b.width * 0.65, b.x + b.width * 0.5, b.x + b.width * 0.4];
      await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: Math.round(pts[0]), y }] });
      for (const x of pts.slice(1)) { await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: Math.round(x), y }] }); await sleep(16); }
      // Let go before the commit distance so nothing changes.
      await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: Math.round(pts[0] - 20), y }] });
      await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      await cdp.detach().catch(() => {});
    });
  }
  await run("ask", async () => {
    await page.getByRole("button", { name: "Ask Docket" }).first().click({ timeout: 3000 });
    await page.waitForSelector("[role=dialog], [data-agent-panel], textarea", { timeout: 8000 });
    await sleep(900);
    await page.keyboard.press("Escape");
  }, { wait: 1200 });
  // Shop and Winter Break: open, scroll, back.
  for (const r of ["/rewards?tab=shop", "/rewards?tab=event", "/projects"]) {
    await run(`visit_${slug(r)}`, async () => {
      await clickNav(page, profile, r);
      await waitRoute(page, r);
      await sleep(1200);
      await scrollMain(page, profile);
    }, { wait: 1200 });
  }
  const memory = await page.evaluate(() => (performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1024 / 1024) : null)).catch(() => null);
  await page.close();
  await ctx.close();
  return { steps: results, memoryMb: memory };
}

/* ---------------- main ---------------- */

const browser = await launch();
const summary = existsSync(join(ROOT, "summary.json")) ? JSON.parse((await import("node:fs")).readFileSync(join(ROOT, "summary.json"), "utf8")) : {};
for (const profile of PROFILE_NAMES) {
  summary[profile] ??= {};
  if (ONLY === "all" || ONLY === "loads") {
    summary[profile].loads ??= {};
    const routes = profile === "phone-slow" ? SLOW_ROUTES : ROUTES;
    for (const r of routes) {
      if (ROUTE_FILTER && !ROUTE_FILTER.includes(r)) continue;
      console.log(`${profile} load ${r}`);
      const metrics = await loadPass(browser, profile, r, { visual: false }).catch((e) => ({ error: String(e) }));
      const visual = args.noVisual ? null : await loadPass(browser, profile, r, { visual: true }).catch((e) => ({ error: String(e) }));
      summary[profile].loads[r] = { metrics, visual };
      const c = metrics.cold ?? {};
      console.log(`  cold: TTFB ${c.ttfb} FCP ${Math.round(c.fcp ?? 0)} LCP ${Math.round(c.lcp ?? 0)} CLS ${(c.cls ?? 0).toFixed(3)} JS ${Math.round((c.jsBytes ?? 0) / 1024)}KB api ${c.apiCount} long ${c.trace?.longestTaskMs}ms; jumps ${visual?.cold?.jumps?.total ?? "-"}`);
      save(join(ROOT, "summary.json"), summary);
    }
  }
  if (ONLY === "all" || ONLY === "flows") {
    console.log(`${profile} flows`);
    summary[profile].flows = await flows(browser, profile).catch((e) => ({ error: String(e.stack ?? e) }));
    save(join(ROOT, "summary.json"), summary);
  }
}
await browser.close();
console.log(`done: ${join(ROOT, "summary.json")}`);
