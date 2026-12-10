/**
 * React re-render counts per interaction, against a dev server (names are
 * only readable in a development build). Hooks React's DevTools global hook
 * and, on every commit, counts the components that actually ran (React's
 * PerformedWork flag) during that commit.
 *
 *   PERF_BASE=http://localhost:3000 node scripts/perf/renders.mjs --label before
 */
import { chromium } from "playwright";
import { join } from "node:path";
import { BASE, OUT, ensureDir, newContext, save, sleep } from "./lib.mjs";

const args = Object.fromEntries(process.argv.slice(2).join(" ").split("--").filter(Boolean).map((a) => { const [k, ...v] = a.trim().split(" "); return [k, v.join(" ") || true]; }));
const LABEL = args.label ?? "before";

const HOOK = () => {
  let last = performance.now();
  const counts = new Map();
  window.__renders = { counts, commits: 0, reset() { counts.clear(); this.commits = 0; } };
  const nameOf = (f) => {
    const t = f.type;
    if (!t || typeof t === "string") return null;
    return t.displayName || t.name || t.render?.displayName || t.render?.name || t.type?.displayName || t.type?.name || null;
  };
  const walk = (fiber) => {
    const stack = [fiber];
    while (stack.length) {
      const f = stack.pop();
      if (!f) continue;
      // Processed in this commit and actually ran (not a bailout).
      if (typeof f.actualStartTime === "number" && f.actualStartTime >= last && (f.flags & 1) === 1) {
        const n = nameOf(f);
        if (n) counts.set(n, (counts.get(n) ?? 0) + 1);
      }
      if (f.sibling) stack.push(f.sibling);
      if (f.child) stack.push(f.child);
    }
  };
  window.__REACT_DEVTOOLS_GLOBAL_HOOK__ = {
    supportsFiber: true,
    renderers: new Map(),
    inject(r) { const id = this.renderers.size + 1; this.renderers.set(id, r); return id; },
    onScheduleFiberRoot() {},
    onCommitFiberRoot(_id, root) {
      try { window.__renders.commits++; walk(root.current); } catch {}
      last = performance.now();
    },
    onCommitFiberUnmount() {},
    onPostCommitFiberRoot() {},
    checkDCE() {},
  };
};

const browser = await chromium.launch();
const out = {};
for (const profile of ["desktop"]) {
  const ctx = await newContext(browser, profile, {});
  await ctx.addInitScript(HOOK);
  const page = await ctx.newPage();
  await page.goto(`${BASE}/today`, { waitUntil: "load" });
  await sleep(6000);
  const measure = async (name, fn) => {
    await page.evaluate(() => window.__renders.reset());
    try { await fn(); } catch (e) { console.log(name, "failed", e.message); }
    await sleep(1500);
    const r = await page.evaluate(() => ({ commits: window.__renders.commits, counts: [...window.__renders.counts.entries()].sort((a, b) => b[1] - a[1]) }));
    const total = r.counts.reduce((n, [, c]) => n + c, 0);
    out[`${profile}:${name}`] = { commits: r.commits, total, top: r.counts };
    console.log(`${profile} ${name}: ${r.commits} commits, ${total} component renders; top: ${r.counts.slice(0, 12).map(([n, c]) => `${n}×${c}`).join(", ")}`);
  };
  const row = () => page.locator(".today-row").first();
  await measure("idle_1.5s", async () => {});
  await measure("star", async () => { await row().getByRole("button", { name: /^(Star|Unstar)$/ }).first().click(); });
  await measure("unstar", async () => { await row().getByRole("button", { name: /^(Star|Unstar)$/ }).first().click(); });
  const taskRow = () => page.locator('.today-row[data-kind="task"]').first();
  await measure("check", async () => { await taskRow().getByRole("button", { name: "Mark as done" }).first().click(); });
  await measure("undo", async () => { await page.getByRole("button", { name: /^undo$/i }).first().click({ timeout: 3000 }); });
  await measure("tab_next", async () => { await page.locator("#today-list [role=tab], #today-list button").filter({ hasText: "Next week" }).first().click({ timeout: 5000 }); });
  await measure("tab_week", async () => { await page.locator("#today-list [role=tab], #today-list button").filter({ hasText: "This week" }).first().click({ timeout: 5000 }); });
  await measure("scroll", async () => { const b = await page.locator("main").boundingBox(); await page.mouse.move(b.x + 300, b.y + 300); for (let i = 0; i < 10; i++) { await page.mouse.wheel(0, 250); await sleep(40); } });
  await ctx.close();
}
save(join(ensureDir(OUT, LABEL), "renders.json"), out);
await browser.close();
