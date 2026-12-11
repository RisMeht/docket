/*
 * How do phone sheets move? Opens the notifications sheet and the account
 * menu at iPhone size with touch, and records where the sheet is on every
 * frame while it opens, follows a finger, and closes. Prints a compact
 * timeline per step and saves screenshots.
 *
 *   STATE=perf-artifacts/scan/state.json node scripts/perf/sheet-probe.mjs http://localhost:3007/today out
 *
 * Timeline rows are "ms:top/opacity" (top of the sheet in px; 844 = off screen).
 */
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";

const [url = "http://localhost:3007/today", name = "sheets"] = process.argv.slice(2);
const out = `perf-artifacts/sheets/${name}`;
mkdirSync(out, { recursive: true });
const dark = process.env.THEME === "dark";

const browser = await chromium.launch();
const ctx = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  colorScheme: dark ? "dark" : "light",
  userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
  storageState: process.env.STATE,
});
const page = await ctx.newPage();
const cdp = await ctx.newCDPSession(page);
let n = 0;
const shot = (s) => page.screenshot({ path: `${out}/${String(++n).padStart(2, "0")}-${s}.png` });

await page.goto(url, { waitUntil: "load", timeout: 180000 });
await page.waitForTimeout(2500);
for (let i = 0; i < 3; i++) await page.locator('button:has-text("Later")').first().click({ timeout: 1500 }).catch(() => {});
await page.waitForTimeout(600);

/** Record the sheet's top and opacity every frame for `ms` while `act` runs. */
async function track(sel, ms, act) {
  await page.evaluate(([sel, ms]) => {
    window.__samp = [];
    const t0 = performance.now();
    const f = () => {
      const el = document.querySelector(sel);
      const t = Math.round(performance.now() - t0);
      if (el) {
        const r = el.getBoundingClientRect();
        window.__samp.push(`${t}:${Math.round(r.top)}/${(+getComputedStyle(el).opacity).toFixed(2)}`);
      } else window.__samp.push(`${t}:gone`);
      if (performance.now() - t0 < ms) requestAnimationFrame(f);
    };
    requestAnimationFrame(f);
  }, [sel, ms]);
  await act();
  await page.waitForTimeout(ms + 100);
  const s = await page.evaluate(() => window.__samp);
  // Keep it short: every 3rd frame plus the last.
  return s.filter((_, i) => i % 3 === 0 || i === s.length - 1).join(" ");
}

/** A one-finger drag, as touch events, from (x, y) by dy over `ms`. */
async function swipe(x, y, dy, ms = 260, hold = 0) {
  const steps = Math.max(6, Math.round(ms / 16));
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
  for (let i = 1; i <= steps; i++) {
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y: y + (dy * i) / steps }] });
    await page.waitForTimeout(ms / steps);
  }
  if (hold) await page.waitForTimeout(hold);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
}

const top = (sel) => page.evaluate((sel) => document.querySelector(sel)?.getBoundingClientRect().top ?? null, sel);

const targets = [
  { name: "notifications", open: 'header button[aria-label$="otifications"]', sel: ".notification-popover" },
  { name: "account", open: 'button[aria-label="Your account"]', sel: ".menu-surface[data-menu]" },
];
const only = process.env.ONLY;
for (const t of targets) {
  if (only && only !== t.name) continue;
  console.log(`\n== ${t.name}`);
  console.log("open:   ", await track(t.sel, 800, () => page.locator(t.open).first().click()));
  await shot(`${t.name}-open`);
  const y0 = await top(t.sel);
  console.log("top after open:", y0);
  // Swipe up from just under the sheet's top edge.
  if (y0 != null) {
    console.log("swipe up:", await track(t.sel, 700, () => swipe(195, y0 + 14, -260, 260)));
    await shot(`${t.name}-after-up`);
    const y1 = await top(t.sel);
    // Small pull down then let go: should spring back.
    console.log("small pull:", await track(t.sel, 800, () => swipe(195, y1 + 14, 60, 200, 80)));
    // Real swipe down: should leave the screen.
    const y2 = await top(t.sel);
    console.log("swipe down:", await track(t.sel, 900, () => swipe(195, y2 + 14, 340, 220)));
    await shot(`${t.name}-after-down`);
    // If still open after one swipe (it went to a smaller size), swipe again.
    const y3 = await top(t.sel);
    if (y3 != null && y3 < 800) {
      console.log("swipe down 2:", await track(t.sel, 900, () => swipe(195, y3 + 14, 340, 220)));
    }
    const left = await page.locator(t.sel).count();
    console.log("still open after swipes:", left > 0 && ((await top(t.sel)) ?? 999) < 800);
  }
  // Open again and close by tapping above the sheet.
  await page.waitForTimeout(400);
  await page.locator(t.open).first().click();
  await page.waitForTimeout(800);
  console.log("tap-out:", await track(t.sel, 700, () => page.touchscreen.tap(195, 60)));
  await page.keyboard.press("Escape").catch(() => {});
  await page.waitForTimeout(500);
}
await browser.close();
