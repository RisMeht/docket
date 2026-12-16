import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { googleTasksFlagAllows } from "@/lib/google-tasks-flag";
import { prisma } from "@/lib/prisma";
import { isAdminEmail } from "@/lib/admin";
import { ROLLOUT_KEYS } from "@/lib/rollouts";
import { flagAllows, prefsOf } from "@/lib/canvas-email/server";
import { DEFAULT_WELLBEING } from "@/lib/wellbeing-prefs";
import { DEFAULT_PREFS as REWARD_DEFAULTS } from "@/lib/rewards/catalog";
import { holidayOn } from "@/lib/rewards/holiday";
import { resolveMode } from "@/lib/fun-mode";
import { eventOn } from "@/lib/rewards/holiday-event";
import { quoteFor } from "@/lib/daily-quote";
import { readFileSync } from "node:fs";
import { shouldAutoTour } from "@/lib/tour";
import { parseDisplay } from "@/lib/display-settings";

/* A brand-new student who isn't an admin and was never put on any list:
   every feature must be there for them by default (Dec 11 wrap-up). */
const EMAIL = "fresh-student-access@school.test";
let user: { id: string; email: string; notificationEmail: string | null; workspaceEmoji: string | null };

beforeAll(async () => {
  await prisma.user.deleteMany({ where: { email: EMAIL } });
  user = await prisma.user.create({ data: { email: EMAIL, passwordHash: "x", name: "Fresh Student" } });
});
afterAll(async () => {
  await prisma.user.delete({ where: { id: user.id } });
});

describe("a fresh non-admin student", () => {
  it("is not an admin and has no saved prefs", () => {
    expect(isAdminEmail(user.email)).toBe(false);
    expect(user.workspaceEmoji).toBeNull();
  });

  it("only Canvas emails, the (off) connect reminders and the (off) Google Tasks import have rollout switches", () => {
    expect(ROLLOUT_KEYS).toEqual(["canvas-emails", "connect-reminders", "google-tasks"]);
  });

  it("doesn't get Google Tasks until it's switched on (Google hasn't verified the app)", () => {
    expect(googleTasksFlagAllows(null, [user.email, user.notificationEmail])).toBe(false);
    expect(googleTasksFlagAllows(JSON.stringify({ everyone: true }), [user.email, user.notificationEmail])).toBe(true);
  });

  it("gets Canvas emails once the switch is on for everyone, with the default mix", () => {
    expect(flagAllows({ everyone: true, emails: [] }, [user.email, user.notificationEmail])).toBe(true);
    const p = prefsOf(user);
    expect(p.off).toBe(false);
    expect(p.kinds).toMatchObject({ graded: "instant", announcement: "instant", due: "instant", newWork: "digest", updated: "digest", comment: "digest", missing: "digest" });
  });

  it("has wellbeing nudges on, and the daily quote off until turned on (simplify pass)", () => {
    expect(DEFAULT_WELLBEING).toMatchObject({ quote: false, focusBreak: true, lateNight: true, overload: true, lateWeek: true });
    expect(quoteFor("2026-12-11").text.length).toBeGreaterThan(0);
  });

  it("starts Simple and is asked Simple or Fun once; Fun turns rewards and the league on", () => {
    // A brand-new account: no Fun until it chooses (lib/fun-mode.ts).
    expect(resolveMode(null, new Date())).toEqual({ fun: false, chosen: false });
    expect(resolveMode({ enabled: true, modeChosen: "2026-12-20" }, new Date())).toEqual({ fun: true, chosen: true });
    expect(REWARD_DEFAULTS.leagueOut).toBe(false);
  });

  it("sees the holidays and the Holiday event without a preview", () => {
    expect(holidayOn("2026-12-11", false)).toBe(true);
    expect(eventOn("2026-12-11")).toBe(true);
  });

  it("gets the one Canvas connect window and the Reconnect bar, with no switch or admin check", () => {
    const layout = readFileSync("src/app/(app)/layout.tsx", "utf8");
    expect(layout).toContain("<CanvasTokenBar />");
    expect(layout).toContain("<CanvasConnectHost />");
    for (const f of ["src/components/canvas/canvas-connect-dialog.tsx", "src/components/canvas-token-bar.tsx", "src/lib/canvas/connect-store.ts", "src/components/canvas/settings-canvas-connect.tsx", "src/components/onboarding/v2/canvas-connect.tsx"]) {
      const src = readFileSync(f, "utf8");
      expect(src, f).not.toMatch(/isAdminEmail|SiteFlag|siteFlag|ROLLOUT|flagAllows|useFlag/);
    }
  });

  it("without Canvas gets the Today connect card, the banner, resume and funnel tracking, with no switch or admin check", () => {
    const layout = readFileSync("src/app/(app)/layout.tsx", "utf8");
    expect(layout).toContain("<ConnectCanvasBanner />");
    expect(readFileSync("src/app/(app)/today/today-client.tsx", "utf8")).toContain("<ConnectCanvasCard />");
    for (const f of ["src/components/today/connect-canvas-card.tsx", "src/components/connect-canvas-banner.tsx", "src/app/(setup)/onboarding/page.tsx", "src/app/api/funnel/route.ts", "src/app/api/canvas/school-guess/route.ts", "src/lib/funnel-client.ts"]) {
      expect(readFileSync(f, "utf8"), f).not.toMatch(/isAdminEmail|SiteFlag|siteFlag|ROLLOUT|flagAllows|useFlag/);
    }
  });

  it("gets Scans and the phone/tablet scanner with no switch or admin check", () => {
    for (const f of ["src/app/(app)/scans/page.tsx", "src/lib/scan/library.ts", "src/lib/scan/device.ts", "src/lib/scan/tracker.ts", "src/lib/scan/enhance.ts", "src/lib/scan/sharpness.ts", "src/lib/scan/camera.ts", "src/components/scan/scan-flow.tsx", "src/components/scan/docket-scanner.tsx", "src/lib/scan/session.ts", "src/lib/scan/pipeline.ts", "src/lib/scan/jobs.ts", "src/lib/scan/budget.ts", "src/components/scan/scan-recovery.tsx", "src/lib/client-report.ts", "src/app/api/client-error/route.ts"]) {
      expect(readFileSync(f, "utf8"), f).not.toMatch(/isAdminEmail|SiteFlag|siteFlag|ROLLOUT|flagAllows|useFlag/);
    }
  });
  it("gets the phone features (launch hand-off, dock, shortcuts, share, voice, offline saves, one banner, instant launch) with no switch or admin check", () => {
    for (const f of ["src/components/launch-splash.tsx", "src/components/app-shell/mobile-nav.tsx", "src/lib/quick-add-draft.ts", "src/lib/voice.ts", "src/components/app-runtime.tsx", "src/app/manifest.ts", "src/lib/push-nudge.ts", "src/components/push/push-nudge.tsx", "src/lib/outbox.ts", "src/components/offline-indicator.tsx", "src/lib/today-banners.ts", "src/components/today/more-banners.tsx", "src/lib/splash.ts", "public/sw.js", "src/components/image-viewer.tsx", "src/components/glitch-report.tsx", "src/lib/page-shot.ts", "src/components/today/sunday-reset.tsx", "src/lib/week-preview.ts", "src/components/share-sheet.tsx", "src/lib/share-inbox.ts", "src/lib/scan/backup.ts", "src/lib/scan-backup-server.ts", "src/app/api/scans/route.ts"]) {
      expect(readFileSync(f, "utf8"), f).not.toMatch(/isAdminEmail|SiteFlag|siteFlag|ROLLOUT|flagAllows|useFlag/);
    }
  });
  it("gets the assignment window's Focus reading (off until they choose it), Turn in or Mark done, and the ••• menu with no switch or admin check", () => {
    expect(parseDisplay(null).assignmentFull).toBe(false);
    const src = readFileSync("src/components/assignment/assignment-detail.tsx", "utf8");
    expect(src).toContain('"Exit focus reading" : "Focus reading"');
    expect(src).toContain("Turn in");
    expect(src).toContain("<MoreDetails filled=");
    expect(src).not.toMatch(/isAdminEmail|SiteFlag|siteFlag|ROLLOUT|flagAllows|useFlag/);
  });
  it("gets the full tour on Today after onboarding, with no switch or admin check", () => {
    const base = { joined: new Date(), now: Date.now(), seen: false, running: false, deepLink: false, onboarding: false };
    expect(shouldAutoTour(base)).toBe(true);
    expect(shouldAutoTour({ ...base, onboarding: true })).toBe(false);
    expect(shouldAutoTour({ ...base, seen: true })).toBe(false);
    expect(shouldAutoTour({ ...base, joined: new Date(Date.now() - 4 * 86400_000) })).toBe(false);
    // Finishing onboarding mustn't mark the tour as seen (Dec 8 swapped it for three tips).
    const onboarding = readFileSync("src/app/(setup)/onboarding/page.tsx", "utf8");
    expect(onboarding).not.toMatch(/docket-tour-seen/);
    for (const f of ["src/components/onboarding/tour-context.tsx", "src/lib/tour.ts"]) {
      expect(readFileSync(f, "utf8"), f).not.toMatch(/isAdminEmail|SiteFlag|siteFlag|ROLLOUT|flagAllows|useFlag/);
    }
  });
  it("gets the Focus rail, Pages switches (all on), Google Tasks and the league leave check with no switch or admin check", () => {
    expect(parseDisplay(null).hiddenPages).toEqual([]);
    const today = readFileSync("src/app/(app)/today/today-client.tsx", "utf8");
    expect(today).toContain("<TodayRail");
    const settings = readFileSync("src/app/(app)/settings/page-client.tsx", "utf8");
    expect(settings).toContain("<PagesSwitches />");
    expect(settings).toContain("<GoogleTasksPanel />");
    expect(readFileSync("src/components/rewards/league-tab.tsx", "utf8")).toContain("<LeaveLeague onLeave={leave} />");
    for (const f of [
      "src/components/today/focus-rail.tsx",
      "src/components/settings/pages-switches.tsx",
      "src/components/settings/google-tasks-panel.tsx",
      "src/lib/google-tasks.ts",
      "src/app/api/google-tasks/route.ts",
      "src/app/api/google-tasks/sync/route.ts",
      "src/app/api/google-tasks/connect/route.ts",
    ]) {
      expect(readFileSync(f, "utf8"), f).not.toMatch(/isAdminEmail|SiteFlag|siteFlag|ROLLOUT|flagAllows|useFlag/);
    }
  });
});
