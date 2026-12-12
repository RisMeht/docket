#!/usr/bin/env node
/* Screenshots of every app screen in WebKit with iPhone sizes, signed in as
 * the perf demo student (scripts/perf/seed.ts), as a home-screen app would
 * see it (standalone faked through matchMedia + navigator.standalone).
 *   PHONE_BASE=http://localhost:3000 node scripts/perf/phone-shots.mjs <outDir> [route ...]
 * Writes <outDir>/<device>/<route>.png (viewport) and <route>-full.png. */
import { webkit } from "playwright";
import { mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const BASE = process.env.PHONE_BASE ?? "http://localhost:3000";
const out = process.argv[2] ?? "perf-artifacts/phone-audit/shots";
const ROUTES = process.argv.slice(3).length ? process.argv.slice(3) : [
  "/today", "/inbox", "/calendar", "/upcoming", "/courses", "/grades", "/notes", "/scans", "/files", "/flashcards",
  "/projects", "/rewards", "/friends", "/analytics", "/activity", "/starred", "/completed", "/more", "/settings", "/guide",
];
const DEVICES = {
  "17pro": { viewport: { width: 402, height: 874 }, deviceScaleFactor: 2 },
  se: { viewport: { width: 375, height: 667 }, deviceScaleFactor: 2 },
};
const { cookie } = JSON.parse(readFileSync("perf-artifacts/session.json", "utf8"));
const url = new URL(BASE);
const browser = await webkit.launch();
for (const [name, d] of Object.entries(DEVICES)) {
  const dir = join(out, name);
  mkdirSync(dir, { recursive: true });
  const ctx = await browser.newContext({
    ...d, isMobile: true, hasTouch: true,
    userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1",
  });
  await ctx.addCookies([{ name: cookie.name, value: cookie.value, domain: url.hostname, path: "/", httpOnly: true, sameSite: "Lax" }]);
  await ctx.addInitScript(() => {
    Object.defineProperty(navigator, "standalone", { get: () => true });
    const mm = window.matchMedia.bind(window);
    window.matchMedia = (q) => (/display-mode:\s*standalone/.test(q) ? { matches: true, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, onchange: null, dispatchEvent: () => false } : mm(q));
    for (const k of ["docket-tour-seen", "docket-missing-tip-seen", "docket-install-dismissed", "docket-holiday-intro-seen"]) localStorage.setItem(k, "1");
  });
  const page = await ctx.newPage();
  for (const r of ROUTES) {
    const file = r.replace(/^\//, "").replace(/[/?=&]/g, "_") || "root";
    try {
      await page.goto(BASE + r, { waitUntil: "networkidle", timeout: 45000 });
    } catch { /* keep what loaded */ }
    await page.waitForTimeout(1200);
    await page.screenshot({ path: join(dir, `${file}.png`) });
    await page.screenshot({ path: join(dir, `${file}-full.png`), fullPage: true }).catch(() => {});
    console.log(name, r, "->", page.url().replace(BASE, ""));
  }
  await ctx.close();
}
await browser.close();
