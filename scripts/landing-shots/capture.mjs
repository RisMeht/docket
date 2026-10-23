// Takes the landing page's screenshots from a local dev server signed in as
// the demo student. Usage: node scripts/landing-shots/capture.mjs <session-cookie-file>
import { chromium } from "playwright-core";
import fs from "node:fs";

const cookie = fs.readFileSync(process.argv[2], "utf8").trim();
const OUT = process.env.OUT ?? new URL("../../public/landing/", import.meta.url).pathname;
const HIDE = `nextjs-portal, .agent-launcher, [data-nextjs-toast], [data-tour-ui] { display: none !important; }`;
const browser = await chromium.launch({ executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", headless: true });

async function shot(name, { path, w = 1280, h = 820, scene = "classic", theme = "light", phone = false, act, clip }) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, ...(phone ? { isMobile: true, hasTouch: true } : {}) });
  await ctx.addCookies([{ name: "docket_session", value: cookie, domain: "localhost", path: "/" }]);
  await ctx.addInitScript(([scene, theme]) => {
    for (const k of ["docket-tour-seen", "docket-missing-tip-seen", "docket-install-dismissed", "docket-push-prompt-dismissed", "docket-v1-seen"]) localStorage.setItem(k, "1");
    localStorage.setItem("docket-scene", scene);
    localStorage.setItem("docket-theme", theme);
  }, [scene, theme]);
  const p = await ctx.newPage();
  await p.goto("http://localhost:3000" + path, { waitUntil: "domcontentloaded" });
  await p.addStyleTag({ content: HIDE }).catch(() => {});
  await p.waitForTimeout(9000);
  await p.addStyleTag({ content: HIDE });
  if (act) await act(p);
  await p.waitForTimeout(1400);
  await p.screenshot({ path: OUT + name + ".jpg", type: "jpeg", quality: 82, ...(clip ? { clip } : {}) });
  await ctx.close();
  console.log("saved", name);
}

const ids = JSON.parse(process.argv[3] ?? "{}");
await shot("today", { path: "/today" });
await shot("turn-in", { path: `/today?assignment=${ids.lab}` });
await shot("grades", { path: "/grades" });
await shot("inbox", { path: "/inbox", act: async (p) => { await p.getByText("Test moved to Thursday").first().click(); } });
await shot("calendar", { path: "/calendar" });
await shot("today-forest", { path: "/today", scene: "forest" });
await shot("today-phone", { path: "/today", w: 390, h: 844, phone: true });
await browser.close();
