// Fresh stills of the current app for the film (film.html prefers these over
// the landing images). Signs in to a LOCAL server with the synthetic QA
// account in .env.local (QA_TEST_*; see scripts/landing-shots/film-seed.ts).
//
//   node scripts/promo/capture.mjs            (needs `npm run dev` on :3000)
import fs from "node:fs";

const { chromium } = await import(process.env.PLAYWRIGHT_CORE ?? "playwright-core");
const BASE = process.env.FILM_BASE ?? "http://localhost:3000";
if (!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(BASE)) throw new Error("Capture only runs against a local server");
const env = Object.fromEntries(fs.readFileSync(new URL("../../.env.local", import.meta.url), "utf8").split("\n").filter((l) => /^QA_TEST_/.test(l)).map((l) => l.split("=")));
const OUT = new URL("./shots/", import.meta.url).pathname;
fs.mkdirSync(OUT, { recursive: true });

const HIDE = "nextjs-portal, [data-nextjs-toast], [data-tour-ui], .agent-launcher { display: none !important; }";
const browser = await chromium.launch({ executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" });

// The local test account's Canvas data is days old, so the app rightly warns
// that it hasn't synced. A real student wouldn't see that; leave it out.
const hideSyncWarning = () => {
  for (const el of document.querySelectorAll("p, span, div")) {
    if (!/hasn't synced|isn't syncing/.test(el.textContent ?? "") || el.children.length > 3) continue;
    const card = el.closest("[class*='bg-danger']");
    if (card) (card.parentElement ?? card).style.display = "none";
  }
};

async function shot(name, path, { w = 1440, h = 900, scale = 3, phone = false, scene = "forest", theme = "light", act } = {}) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: scale, ...(phone ? { isMobile: true, hasTouch: true } : {}) });
  await ctx.addInitScript(([scene, theme]) => {
    for (const k of ["docket-tour-seen", "docket-missing-tip-seen", "docket-install-dismissed", "docket-push-prompt-dismissed", "docket-v1-seen", "docket-rewards-tour-seen"]) localStorage.setItem(k, "1");
    localStorage.setItem("docket-scene", scene);
    localStorage.setItem("docket-theme", theme);
  }, [scene, theme]);
  const page = await ctx.newPage();
  await page.goto(BASE + "/login");
  await page.getByLabel("Email").fill(env.QA_TEST_EMAIL);
  await page.getByLabel("Password").fill(env.QA_TEST_PASSWORD);
  await page.getByRole("button", { name: /^log in$/i }).click();
  await page.waitForURL(/\/(today|onboarding)/, { timeout: 30000 });
  await page.goto(BASE + path);
  await page.addStyleTag({ content: HIDE });
  await page.waitForTimeout(7000);
  await page.addStyleTag({ content: HIDE });
  await page.evaluate(hideSyncWarning);
  if (act) await act(page);
  await page.waitForTimeout(1200);
  await page.evaluate(hideSyncWarning);
  await page.mouse.move(w - 2, h - 2);
  await page.screenshot({ path: OUT + name + ".jpg", type: "jpeg", quality: 90 });
  await ctx.close();
  console.log("saved", name);
}

await shot("mac-today", "/today");
await shot("mac-calendar", "/calendar");
await shot("mac-inbox", "/inbox", { act: (p) => p.getByText("Your essay draft").first().click() });
await shot("phone-today", "/today", { w: 390, h: 844, scale: 3, phone: true });
// The same Today in other scenes, for the film's beat cuts (FILM_SCENES=0 skips).
if (process.env.FILM_SCENES !== "0") {
  for (const [scene, theme] of [["aurora", "dark"], ["sakura", "light"], ["synthwave", "dark"], ["ocean", "light"], ["space", "dark"], ["sunset", "light"], ["city", "dark"], ["garden", "light"], ["alpine", "light"], ["reef", "dark"], ["beach", "light"], ["rain", "dark"]]) {
    await shot(`scene-${scene}`, "/today", { scene, theme, scale: 2 });
  }
}
await browser.close();
