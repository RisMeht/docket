// Fails when liquid glass loses its blur on any frame.
//
// Chrome turns an element with opacity < 1, a filter, a mask or a clip-path
// into a "backdrop root": every glass surface inside it blurs only what is
// inside that element (nothing), so the glass shows flat and see-through
// until the animation ends, then pops back. Rishaan saw this as glass
// "taking a second to load". This walks the app like a person would (cold
// loads on a slow CPU, page switches, tabs, segmented controls, try-on in
// Rewards, pop-ups) and watches every frame for a glass surface with such
// an ancestor.
//
//   npm run dev
//   npm run test:glass            (or: node scripts/glass-check.mjs <baseUrl>)
//
// Env: GLASS_EMAIL, GLASS_PASSWORD for a local test account.
import { createRequire } from "node:module";

// Playwright is not a dependency: use the copy on this machine.
const { chromium } = createRequire(import.meta.url)("playwright");

const BASE = process.argv[2] ?? "http://localhost:3000";
const EMAIL = process.env.GLASS_EMAIL ?? "smoketest@example.com";
const PASSWORD = process.env.GLASS_PASSWORD ?? "Password123!";
const PAGES = process.env.GLASS_PAGES ? process.env.GLASS_PAGES.split(",") : ["/today", "/calendar", "/inbox", "/grades", "/rewards", "/rewards?tab=style", "/rewards?tab=progress", "/settings", "/notes", "/more"];

function probe() {
  const GLASS = ".glass, .lg-overlay, .dialog-surface, .material-chrome, .mobile-tabbar, .reward-glass, .ask-bar, .ask-sheet";
  const seen = new Map();
  const name = (e) => `${e.tagName.toLowerCase()}.${[...e.classList].slice(0, 5).join(".")}`.slice(0, 140);
  const tick = () => {
    for (const g of document.querySelectorAll(GLASS)) {
      const r = g.getBoundingClientRect();
      if (r.width < 8 || r.height < 8 || r.bottom < 0 || r.top > innerHeight) continue;
      const gs = getComputedStyle(g);
      if (!gs.backdropFilter || gs.backdropFilter === "none") {
        // Glass inside glass is a platter on purpose, and the reduced and
        // frosted modes turn blur off. Anything else should be frosted from
        // its first frame (late CSS or a class added after hydration).
        // A clear shell whose pieces are the glass (search) is fine too.
        const quiet = g.parentElement?.closest(GLASS) || /rgba\(0, 0, 0, 0\)|transparent/.test(gs.backgroundColor) || document.documentElement.matches('[data-perf="lite"], [data-panels="frosted"]');
        if (!quiet && Number(gs.opacity) > 0.02) {
          const key = `${location.pathname}${location.search} :: no blur > ${name(g)} [state=${g.getAttribute("data-state")} op=${Number(gs.opacity).toFixed(2)} bf=${gs.backdropFilter}]`;
          seen.set(key, (seen.get(key) ?? 0) + 1);
          if (!window.__glassWhy) window.__glassWhy = { cls: g.className, text: (g.textContent || "").slice(0, 60), vars: ["--lg-blur", "--lg-blur-thick", "--lg-blur-regular", "--material-blur"].map((v) => v + "=" + gs.getPropertyValue(v)), html: document.documentElement.getAttributeNames().map((n) => n + "=" + document.documentElement.getAttribute(n)).join(" ").slice(0, 400) };
        }
        continue;
      }
      for (let a = g.parentElement; a && a !== document.documentElement; a = a.parentElement) {
        const cs = getComputedStyle(a);
        const op = Number(cs.opacity);
        // A fully invisible wrapper hides the glass too: nothing to see.
        const why = op < 0.999 && op > 0.02 ? "opacity" : cs.filter !== "none" ? "filter" : cs.maskImage && cs.maskImage !== "none" ? "mask" : cs.clipPath !== "none" ? "clip-path" : null;
        if (!why) continue;
        const key = `${location.pathname}${location.search} :: ${name(a)} (${why}) > ${name(g)}`;
        seen.set(key, (seen.get(key) ?? 0) + 1);
        break;
      }
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  window.__glassHits = () => [...seen.entries()];
}

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
// Full glass, not the Chromebook "lite" path.
await ctx.addInitScript(() => {
  Object.defineProperty(navigator, "hardwareConcurrency", { get: () => 8 });
  Object.defineProperty(navigator, "deviceMemory", { get: () => 8 });
});
await ctx.addInitScript(probe);
const page = await ctx.newPage();
const cdp = await ctx.newCDPSession(page);
await page.goto(`${BASE}/login`);
await page.fill("input[type=email]", EMAIL);
await page.fill("input[type=password]", PASSWORD);
await page.keyboard.press("Enter");
await page.waitForURL((u) => !u.toString().includes("/login"), { timeout: 120000 }).catch(() => {});

const all = new Map();
let why = null;
const collect = async () => {
  why ??= await page.evaluate(() => window.__glassWhy ?? null).catch(() => null);
  for (const [k, v] of await page.evaluate(() => window.__glassHits?.() ?? [])) all.set(k, Math.max(all.get(k) ?? 0, v));
};
const settle = (ms = 900) => page.waitForTimeout(ms);
const dismiss = async () => {
  for (let i = 0; i < 2; i++) { await page.keyboard.press("Escape"); await page.waitForTimeout(150); }
};

for (const path of PAGES) {
  // Cold load on a slow CPU: the first frames are where late CSS or a
  // client-only class would show.
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  await page.goto(BASE + path, { waitUntil: "load", timeout: 120000 }).catch(() => {});
  await settle(2500);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
  await dismiss();
  await collect();
  // Tabs, segmented controls and pressable pieces (Rewards try-on).
  const toggles = await page.$$("main [role=tab], main [role=radio], main [aria-pressed]");
  for (const t of toggles.slice(0, 14)) {
    await t.click({ timeout: 1500 }).catch(() => {});
    await settle(500);
    await collect();
  }
  await dismiss();
}

// Rewards try-on: the bar that rises when you try a piece on.
await page.goto(BASE + "/rewards?tab=style&s=docket", { waitUntil: "load" }).catch(() => {});
await settle(2500);
await dismiss();
for (let i = 0; i < 3; i++) {
  await page.evaluate((n) => document.querySelectorAll(".rw-piece")[n]?.click(), i);
  await settle(600);
  await collect();
}

// Page switches through the sidebar.
await page.goto(BASE + "/today", { waitUntil: "load" }).catch(() => {});
await settle(1500);
await dismiss();
for (const href of ["/calendar", "/inbox", "/grades", "/rewards", "/settings", "/today"]) {
  await page.click(`.app-sidebar a[href="${href}"]`, { timeout: 3000 }).catch(() => {});
  await settle(1400);
  await collect();
}

// Pop-ups: new task and search.
await page.click('button:has-text("New task")', { timeout: 3000 }).catch(() => {});
await settle(700);
await collect();
await dismiss();
await page.keyboard.press("Control+k");
await settle(700);
await collect();
await dismiss();

await browser.close();
const hits = [...all.entries()];
if (why && process.env.GLASS_DEBUG) console.log(JSON.stringify(why, null, 1));
if (hits.length) {
  console.log(`Glass lost its blur in ${hits.length} place(s):`);
  for (const [k, v] of hits) console.log(`  ${v} frames  ${k}`);
  process.exit(1);
}
console.log("Glass kept its blur on every frame checked.");
