/*
 * Phone sheet and window exits in real WebKit (Playwright, iPhone size,
 * touch). Samples every frame of a close: where the sheet's top edge is and
 * how dark the dim is, until both unmount, plus a few screenshots.
 *
 *   node scripts/perf/sheet-motion.mjs <base> <label> [webkit|chromium] [phone|desktop]
 * Uses perf-artifacts/session.json (npx tsx scripts/perf/seed.ts).
 * Out: perf-artifacts/motion/<label>/{report.json, *.png}
 */
import { webkit, chromium } from "playwright";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const [base = "http://localhost:3000", label = "run", engine = "webkit", form = "phone"] = process.argv.slice(2);
const OUT = `perf-artifacts/motion/${label}`;
mkdirSync(OUT, { recursive: true });
const { cookie } = JSON.parse(readFileSync("perf-artifacts/session.json", "utf8"));
const phone = form === "phone";
const browser = await (engine === "webkit" ? webkit : chromium).launch();
const ctx = await browser.newContext({
  viewport: phone ? { width: 393, height: 852 } : { width: 1440, height: 900 },
  deviceScaleFactor: phone ? 3 : 1,
  isMobile: phone && engine !== "firefox",
  hasTouch: phone,
  colorScheme: "light",
});
await ctx.addCookies([{ name: cookie.name, value: cookie.value, url: base }]);
const page = await ctx.newPage();

const SAMPLE = String.raw`async (how) => {
  // The topmost window (another, like the terms, may sit under it).
  const all = document.querySelectorAll('.dialog-surface[data-state=open]');
  const s = all[all.length - 1];
  const prev = s?.previousElementSibling;
  const o = prev && prev.matches('.dialog-overlay') ? prev : null;
  if (!s) return { error: 'no dialog' };
  const H = innerHeight;
  const frames = [];
  const t0 = performance.now();
  if (how === 'escape') (s.querySelector('[data-dialog-close], button[aria-label=Close]') ?? s).dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  if (how === 'throw') {
    const r = s.getBoundingClientRect();
    const x = r.left + r.width / 2, y0 = r.top + 40;
    // Desktop WebKit has no Touch constructor: plain events carrying the
    // fields the drag reads (touches[].clientX/Y) stand in for a finger.
    const target = s.querySelector('h2') ?? s;
    const fire = (type, y) => {
      const e = new Event(type, { bubbles: true, cancelable: true });
      const list = type === 'touchend' ? [] : [{ identifier: 1, clientX: x, clientY: y, target }];
      Object.defineProperty(e, 'touches', { value: list });
      Object.defineProperty(e, 'changedTouches', { value: [{ identifier: 1, clientX: x, clientY: y, target }] });
      target.dispatchEvent(e);
    };
    fire('touchstart', y0);
    for (let i = 1; i <= 8; i++) {
      await new Promise((r) => requestAnimationFrame(r));
      fire('touchmove', y0 + i * 18);
    }
    fire('touchend', y0 + 144);
  }
  await new Promise((res) => {
    const tick = () => {
      const t = Math.round(performance.now() - t0);
      const on = s.isConnected, oOn = !!o && o.isConnected;
      const top = on ? Math.round(s.getBoundingClientRect().top) : null;
      frames.push({ t, tr: on ? getComputedStyle(s).transform : null, top, visiblePx: on ? Math.max(0, H - top) : 0, dim: oOn ? +(+getComputedStyle(o).opacity).toFixed(2) : null, op: on ? +(+getComputedStyle(s).opacity).toFixed(2) : null, solid: on ? s.hasAttribute('data-dragging') : null });
      if ((on || oOn) && t < 1500) requestAnimationFrame(tick); else res();
    };
    requestAnimationFrame(tick);
  });
  const last = [...frames].reverse().find((f) => f.top !== null);
  const lastDim = [...frames].reverse().find((f) => f.dim !== null);
  return { H, frames, unmountAt: frames.find((f) => f.top === null)?.t, visibleAtUnmount: last?.visiblePx, dimGoneAt: frames.find((f) => f.dim === null)?.t, dimAtUnmount: lastDim?.dim };
}`;

async function openReport() {
  await page.goto(`${base}/more`, { waitUntil: "networkidle" });
  await page.waitForTimeout(1500);
  // Anything that opened by itself (a one-time sheet) goes first.
  await page.evaluate(() => window.dispatchEvent(new CustomEvent("docket:ui", { detail: "glitch-report" })));
  await page.getByText("Report a glitch").first().waitFor();
  await page.waitForTimeout(900);
}

const report = {};
for (const how of phone ? ["escape", "throw"] : ["escape"]) {
  await openReport();
  await page.screenshot({ path: `${OUT}/${how}-open.png` });
  const shots = (async () => {
    for (const ms of [60, 140, 220]) {
      await page.waitForTimeout(ms === 60 ? 60 : 80);
      await page.screenshot({ path: `${OUT}/${how}-${ms}ms.png` }).catch(() => {});
    }
  })();
  report[how] = await page.evaluate(`(${SAMPLE})(${JSON.stringify(how)})`);
  await shots;
}
writeFileSync(`${OUT}/report.json`, JSON.stringify(report, null, 1));
for (const [how, r] of Object.entries(report)) {
  if (r.error) { console.log(how, r.error); continue; }
  console.log(`${label} ${how}: unmount ${r.unmountAt}ms, visible at unmount ${r.visibleAtUnmount}px, dim gone ${r.dimGoneAt}ms (dim ${r.dimAtUnmount} at its last frame)`);
  console.log("  " + r.frames.filter((_, i) => i % 2 === 0).map((f) => `${f.t}:${f.visiblePx}${f.dim !== null ? `/${f.dim}` : ""}${f.solid ? "s" : ""}`).join(" "));
}
await browser.close();
