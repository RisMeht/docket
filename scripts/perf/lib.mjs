/*
 * Shared pieces for the perf scripts (scripts/perf/*.mjs): browser profiles,
 * throttling, the in-page probe (web vitals, layout shifts with their
 * sources, event timing, and a per-frame layout sampler), CDP screencast
 * frames, and Chrome trace analysis. Output goes to perf-artifacts/ (gitignored).
 */
import { chromium } from "playwright";
import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";

export const BASE = process.env.PERF_BASE ?? "http://localhost:3009";
export const OUT = process.env.PERF_OUT ?? "perf-artifacts";

export const PROFILES = {
  desktop: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, isMobile: false, hasTouch: false },
  phone: {
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 3,
    isMobile: true,
    hasTouch: true,
    userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
  },
  // The phone with a 4x slower CPU and DevTools' "Fast 4G" network.
  "phone-slow": {
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 3,
    isMobile: true,
    hasTouch: true,
    userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
    cpu: 4,
    network: { latency: 165, downloadThroughput: (9 * 1024 * 1024) / 8 * 0.9, uploadThroughput: (1.5 * 1024 * 1024) / 8 * 0.9 },
  },
};

export function session() {
  const f = join(OUT, "session.json");
  if (!existsSync(f)) throw new Error("No perf-artifacts/session.json: run `npx tsx scripts/perf/seed.ts` first.");
  return JSON.parse(readFileSync(f, "utf8"));
}

export function ensureDir(...parts) {
  const d = join(...parts);
  mkdirSync(d, { recursive: true });
  return d;
}

export async function launch() {
  return chromium.launch({ args: ["--enable-precise-memory-info", "--disable-features=PaintHolding"] });
}

/** A fresh, signed-in context for a profile (cold: empty cache, no service worker). */
export async function newContext(browser, profileName, { video, sample } = {}) {
  const p = PROFILES[profileName];
  const { cookie } = session();
  const url = new URL(BASE);
  const ctx = await browser.newContext({
    viewport: p.viewport,
    deviceScaleFactor: p.deviceScaleFactor,
    isMobile: p.isMobile,
    hasTouch: p.hasTouch,
    userAgent: p.userAgent,
    colorScheme: "light",
    timezoneId: "America/Los_Angeles",
    serviceWorkers: "block",
    ...(video ? { recordVideo: { dir: video, size: p.viewport } } : {}),
  });
  await ctx.addCookies([{ name: cookie.name, value: cookie.value, domain: url.hostname, path: "/", httpOnly: true, sameSite: "Lax" }]);
  // Keep first-visit popups (tours, What's new, launch announcements) out of
  // the way so runs are comparable; the student's own banners still show.
  // A returning student: one-time welcome popups were already seen (they're
  // not what a student sees on a normal open, and their art skews LCP).
  await ctx.addInitScript(() => {
    try {
      for (const k of ["docket-holiday-26-welcome", "docket-holiday-event-26-welcome", "docket-missing-tip-seen", "docket-tour-seen"]) {
        if (localStorage.getItem(k) === null) localStorage.setItem(k, "1");
      }
    } catch {}
  });
  if (sample) await ctx.addInitScript(() => { window.__perfSample = true; });
  await ctx.addInitScript({ content: PROBE });
  return ctx;
}

/** Throttle a page the way its profile says (CPU and network). */
export async function throttle(page, profileName) {
  const p = PROFILES[profileName];
  const cdp = await page.context().newCDPSession(page);
  if (p.cpu) await cdp.send("Emulation.setCPUThrottlingRate", { rate: p.cpu });
  if (p.network) {
    await cdp.send("Network.enable");
    await cdp.send("Network.emulateNetworkConditions", { offline: false, ...p.network });
  }
  return cdp;
}

/*
 * The in-page probe, injected before any page script. Records:
 *  - FCP, LCP (with the element), CLS with every shift's source nodes
 *  - long tasks, event timing (INP candidates)
 *  - when window.__perfSample is on: every animation frame for the first
 *    6 s, the box and opacity of the page's landmarks (main's tree to depth
 *    5, the sidebar, the top bar, the tab bar), and the theme state, so a
 *    script can list everything that appears late, moves, resizes, fades
 *    or swaps colour, frame by frame.
 */
export const PROBE = String.raw`(() => {
  if (window.__perf) return;
  const P = (window.__perf = { fcp: null, lcp: null, lcpEl: null, cls: 0, shifts: [], longtasks: [], events: [], frames: [], theme: [], marks: [] });
  const desc = (n) => {
    if (!n) return null;
    if (n.nodeType !== 1) return n.nodeName;
    let s = n.tagName.toLowerCase();
    if (n.id) s += "#" + n.id;
    const c = (n.getAttribute("class") || "").split(/\s+/).filter((x) => x && !x.includes("[") && !x.includes(":")).slice(0, 3);
    if (c.length) s += "." + c.join(".");
    const a = n.getAttribute("aria-label") || n.getAttribute("data-tour") || n.getAttribute("href");
    if (a) s += "[" + a.slice(0, 40) + "]";
    const text = (n.textContent || "").trim().replace(/\s+/g, " ").slice(0, 32);
    if (text) s += ' "' + text + '"';
    return s;
  };
  const r = (x) => (x ? [Math.round(x.x), Math.round(x.y), Math.round(x.width), Math.round(x.height)] : null);
  const obs = (type, fn, extra) => { try { new PerformanceObserver((l) => l.getEntries().forEach(fn)).observe({ type, buffered: true, ...(extra || {}) }); } catch (e) {} };
  obs("paint", (e) => { if (e.name === "first-contentful-paint") P.fcp = e.startTime; });
  obs("largest-contentful-paint", (e) => { P.lcp = e.startTime; P.lcpEl = desc(e.element); P.lcpSize = e.size; });
  obs("layout-shift", (e) => {
    if (e.hadRecentInput) return;
    P.cls += e.value;
    P.shifts.push({ t: Math.round(e.startTime), value: +e.value.toFixed(4), sources: (e.sources || []).map((s) => ({ node: desc(s.node), from: r(s.previousRect), to: r(s.currentRect) })) });
  });
  obs("longtask", (e) => P.longtasks.push({ t: Math.round(e.startTime), d: Math.round(e.duration) }));
  obs("event", (e) => {
    if (!e.interactionId) return;
    P.events.push({ name: e.name, t: Math.round(e.startTime), d: Math.round(e.duration), input: Math.round(e.processingStart - e.startTime), proc: Math.round(e.processingEnd - e.processingStart), present: Math.round(e.startTime + e.duration - e.processingEnd), id: e.interactionId, target: desc(e.target) });
  }, { durationThreshold: 16 });

  // Frame sampler (visual mode only).
  const keyOf = (el) => {
    const parts = [];
    for (let n = el; n && n !== document.body; n = n.parentElement) {
      let s = n.tagName.toLowerCase();
      const c = (n.getAttribute("class") || "").split(/\s+/).find((x) => x && /^[a-z][a-z-]+$/.test(x) && !/^(flex|grid|relative|absolute|block|hidden|min|max|w|h|p|m|mt|mb|px|py|gap|items|justify|text|font|rounded|overflow|shrink|order|glass|sticky|contents)(-|$)/.test(x));
      if (n.id) s += "#" + n.id; else if (c) s += "." + c;
      const tour = n.getAttribute("data-tour") || n.getAttribute("aria-label");
      if (tour) s += "[" + tour.slice(0, 24) + "]";
      parts.unshift(s);
    }
    return parts.slice(-6).join(">");
  };
  const roots = () => {
    const all = [...document.querySelectorAll("main, aside, header, nav, [data-sidebar-scroll], .scene-bg, [role=dialog], [data-sonner-toaster]")];
    return all.filter((el) => !all.some((o) => o !== el && o.contains(el)));
  };
  let last = new Map();
  const sample = (now) => {
    const t = Math.round(performance.now());
    if (t > 6000 && !window.__perfSampleForever) return;
    const seen = new Map();
    const changes = [];
    const visit = (el, depth) => {
      if (depth > 5) return;
      const b = el.getBoundingClientRect();
      if (b.width * b.height >= 64) {
        const cs = getComputedStyle(el);
        const v = [Math.round(b.x), Math.round(b.y), Math.round(b.width), Math.round(b.height), +(+cs.opacity).toFixed(2), cs.visibility === "hidden" || cs.display === "none" ? 0 : 1];
        let k = keyOf(el);
        while (seen.has(k)) k += "+";
        seen.set(k, v);
        const p = last.get(k);
        if (!p || p.some((x, i) => Math.abs(x - v[i]) > (i === 4 ? 0.04 : 1))) changes.push([k, v, p ? 0 : 1, desc(el).slice(0, 90)]);
      }
      for (const c of el.children) visit(c, depth + 1);
    };
    for (const root of roots()) visit(root, 0);
    const gone = [];
    for (const k of last.keys()) if (!seen.has(k)) gone.push(k);
    last = seen;
    if (changes.length || gone.length) P.frames.push({ t, changes, gone });
    const de = document.documentElement;
    const th = [de.className, de.getAttribute("data-theme") || "", de.getAttribute("data-scene") || "", document.body ? getComputedStyle(document.body).backgroundColor : "", getComputedStyle(de).getPropertyValue("--accent").trim()].join("|");
    if (!P.theme.length || P.theme[P.theme.length - 1].v !== th) P.theme.push({ t, v: th });
    requestAnimationFrame(sample);
  };
  // Sampling starts as soon as it's switched on (at load, or later in a flow).
  const boot = () => (window.__perfSample ? sample() : requestAnimationFrame(boot));
  requestAnimationFrame(boot);
})();`;

/** CDP screencast: every painted frame as a JPEG with its time (ms) from `t0`. */
export async function startScreencast(page, dir, t0Ref) {
  const cdp = await page.context().newCDPSession(page);
  const frames = [];
  cdp.on("Page.screencastFrame", async (f) => {
    const t = Math.round(f.metadata.timestamp * 1000 - t0Ref.value);
    const name = `f${String(frames.length).padStart(4, "0")}_${String(Math.max(0, t)).padStart(5, "0")}ms.jpg`;
    writeFileSync(join(dir, name), Buffer.from(f.data, "base64"));
    frames.push({ t, name });
    cdp.send("Page.screencastFrameAck", { sessionId: f.sessionId }).catch(() => {});
  });
  await cdp.send("Page.startScreencast", { format: "jpeg", quality: 60, everyNthFrame: 1 });
  return { frames, stop: async () => { await cdp.send("Page.stopScreencast").catch(() => {}); } };
}

/** Collected probe data from the page. */
export async function probe(page) {
  return page.evaluate(() => {
    const nav = performance.getEntriesByType("navigation")[0];
    const res = performance.getEntriesByType("resource");
    const js = res.filter((r) => r.initiatorType === "script" || /\.js(\?|$)/.test(r.name));
    const api = res.filter((r) => /\/api\//.test(r.name));
    return {
      url: location.pathname + location.search,
      ttfb: nav ? Math.round(nav.responseStart - nav.startTime) : null,
      domContentLoaded: nav ? Math.round(nav.domContentLoadedEventEnd) : null,
      load: nav ? Math.round(nav.loadEventEnd) : null,
      htmlBytes: nav ? nav.transferSize || nav.encodedBodySize : null,
      jsBytes: js.reduce((n, r) => n + (r.encodedBodySize || r.transferSize || 0), 0),
      jsDecoded: js.reduce((n, r) => n + (r.decodedBodySize || 0), 0),
      jsCount: js.length,
      apiCount: api.length,
      api: api.map((r) => ({ url: r.name.replace(location.origin, ""), start: Math.round(r.startTime), end: Math.round(r.responseEnd), bytes: r.encodedBodySize || r.transferSize })),
      memory: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1024 / 1024) : null,
      ...window.__perf,
    };
  });
}

/*
 * Trace analysis: long main-thread tasks, forced layouts (layout/style
 * started from script), style/layout/paint totals, and frames (presented
 * vs dropped) from the compositor's PipelineReporter.
 */
export function analyzeTrace(file) {
  const raw = JSON.parse(readFileSync(file, "utf8"));
  const events = raw.traceEvents ?? raw;
  // The renderer main thread: the one with the most RunTask time in the page's renderer.
  const threads = new Map();
  for (const e of events) if (e.name === "thread_name") threads.set(`${e.pid}:${e.tid}`, e.args?.name);
  const mains = [...threads.entries()].filter(([, n]) => n === "CrRendererMain").map(([k]) => k);
  const byThread = new Map();
  for (const e of events) {
    if (e.ph !== "X" || e.name !== "RunTask") continue;
    const k = `${e.pid}:${e.tid}`;
    if (!mains.includes(k)) continue;
    byThread.set(k, (byThread.get(k) ?? 0) + (e.dur ?? 0));
  }
  const main = [...byThread.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
  const onMain = (e) => `${e.pid}:${e.tid}` === main;
  // (a loop, not Math.min(...): a long trace overflows the call stack)
  let ts0 = Infinity;
  for (const e of events) if (e.ts > 0 && e.ts < ts0 && onMain(e)) ts0 = e.ts;
  const ms = (us) => Math.round(us / 100) / 10;
  const tasks = events.filter((e) => onMain(e) && e.ph === "X" && e.name === "RunTask");
  const long = tasks.filter((e) => e.dur > 50_000).map((e) => ({ at: ms(e.ts - ts0), dur: ms(e.dur) }));
  const total = (name) => ms(events.filter((e) => onMain(e) && e.ph === "X" && e.name === name).reduce((n, e) => n + (e.dur ?? 0), 0));
  const count = (name) => events.filter((e) => onMain(e) && e.name === name && (e.ph === "X" || e.ph === "B")).length;
  // Forced: a Layout / UpdateLayoutTree that carries a JS stack (started by script reading layout).
  const forced = events
    .filter((e) => onMain(e) && (e.name === "Layout" || e.name === "UpdateLayoutTree") && (e.args?.beginData?.stackTrace?.length || e.args?.data?.stackTrace?.length))
    .map((e) => {
      const st = e.args?.beginData?.stackTrace ?? e.args?.data?.stackTrace ?? [];
      return { kind: e.name, at: ms(e.ts - ts0), dur: ms(e.dur ?? 0), fn: st[0] ? `${st[0].functionName || "(anon)"} ${String(st[0].url).split("/").pop()}:${st[0].lineNumber}` : "" };
    });
  const forcedTop = Object.entries(
    forced.reduce((m, f) => ((m[f.fn] = (m[f.fn] ?? 0) + f.dur), m), {})
  ).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([fn, d]) => ({ fn, totalMs: Math.round(d * 10) / 10 }));
  // Frames from the compositor.
  const reporters = events.filter((e) => e.name === "PipelineReporter" && e.args?.chrome_frame_reporter);
  const frameState = reporters.reduce((m, e) => {
    const s = e.args.chrome_frame_reporter.state;
    m[s] = (m[s] ?? 0) + 1;
    return m;
  }, {});
  const scriptMs = ms(events.filter((e) => onMain(e) && e.ph === "X" && (e.name === "FunctionCall" || e.name === "EvaluateScript" || e.name === "v8.compile" || e.name === "TimerFire" || e.name === "EventDispatch" || e.name === "FireAnimationFrame")).reduce((n, e) => n + (e.dur ?? 0), 0));
  return {
    mainThreadBusyMs: ms(tasks.reduce((n, e) => n + e.dur, 0)),
    scriptMs,
    styleMs: total("UpdateLayoutTree"),
    styleCount: count("UpdateLayoutTree"),
    layoutMs: total("Layout"),
    layoutCount: count("Layout"),
    paintMs: total("Paint"),
    paintCount: count("Paint"),
    prePaintMs: total("PrePaint"),
    compositeLayersMs: total("Layerize") + total("UpdateLayer"),
    longTasks: long,
    longestTaskMs: long.reduce((m, t) => Math.max(m, t.dur), 0),
    forcedLayouts: forced.length,
    forcedLayoutMs: Math.round(forced.reduce((n, f) => n + f.dur, 0) * 10) / 10,
    forcedTop,
    frames: frameState,
    droppedPct: frameState.STATE_PRESENTED_ALL || frameState.STATE_DROPPED ? Math.round((100 * (frameState.STATE_DROPPED ?? 0)) / ((frameState.STATE_PRESENTED_ALL ?? 0) + (frameState.STATE_PRESENTED_PARTIAL ?? 0) + (frameState.STATE_DROPPED ?? 0))) : null,
  };
}

export const TRACE_CATEGORIES = [
  "devtools.timeline",
  "disabled-by-default-devtools.timeline",
  "disabled-by-default-devtools.timeline.frame",
  "disabled-by-default-devtools.timeline.stack",
  "blink.user_timing",
  "loading",
  "latencyInfo",
  "v8.execute",
  "cc",
  "gpu",
  "viz",
  "benchmark",
];

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function save(file, data) {
  writeFileSync(file, typeof data === "string" ? data : JSON.stringify(data, null, 2));
}
