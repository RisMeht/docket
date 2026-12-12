import { describe, expect, it } from "vitest";
import { connectFunnel, type FunnelUser } from "@/lib/connect-funnel";
import { withFunnelEnv, withFunnelSteps, funnelEnvOf } from "@/lib/account-state";
import { browserKind, deviceKind } from "@/lib/ua-kind";
import { emailDomain, personalDomain, schoolSearchFor } from "@/lib/school-detect";
import { connectReminderEmail, reminderDue, remindersOn, withReminderSent } from "@/lib/connect-reminders";

const NOW = Date.parse("2026-12-11T20:00:00Z");
const DAY = 86_400_000;
const u = (over: Partial<FunnelUser>): FunnelUser => ({ createdAt: new Date(NOW - 10 * DAY), workspaceEmoji: null, connectedAt: null, hasClasses: false, firstTodayAt: null, activeDays: [], ...over });

describe("connect funnel", () => {
  it("counts each step and splits by device", () => {
    let raw = withFunnelSteps(null, ["connect_shown", "ext_detected", "allow_clicked"], NOW)!;
    raw = withFunnelEnv(raw, { device: "chromebook", browser: "chrome" })!;
    const report = connectFunnel([
      u({ workspaceEmoji: raw, connectedAt: new Date(NOW - 9 * DAY), hasClasses: true, firstTodayAt: new Date(), activeDays: ["2026-12-01", "2026-12-02", "2026-12-08"] }),
      u({ workspaceEmoji: withFunnelSteps(null, ["connect_shown", "skipped"], NOW) }),
      u({}),
      u({ createdAt: new Date(NOW - 40 * DAY) }),
    ], NOW);
    const n = Object.fromEntries(report.rows.map((r) => [r.id, r.n]));
    expect(report.signups).toBe(3);
    expect(n).toMatchObject({ signup: 3, shown: 2, tried: 1, saved: 1, sync: 1, today: 1, d2: 1, d7: 1 });
    expect(report.ways.find((w) => w.id === "skipped")?.n).toBe(1);
    expect(report.byDevice.find((d) => d.key === "chromebook")).toEqual({ key: "chromebook", signups: 1, connected: 1 });
  });

  it("keeps errors and the first device only", () => {
    const raw = withFunnelSteps(null, ["connect_error"], NOW, "key_refused")!;
    expect(connectFunnel([u({ workspaceEmoji: raw })], NOW).errors).toEqual([{ reason: "key_refused", n: 1 }]);
    const env = withFunnelEnv(null, { device: "mac", browser: "safari" });
    expect(withFunnelEnv(env, { device: "iphone", browser: "safari" })).toBeNull();
    expect(funnelEnvOf(env)).toEqual({ device: "mac", browser: "safari" });
  });
});

describe("device and browser kinds", () => {
  it("tells the common ones apart", () => {
    expect(deviceKind("Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) Chrome/120")).toBe("chromebook");
    expect(deviceKind("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605", 5)).toBe("ipad");
    expect(deviceKind("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)")).toBe("iphone");
    expect(browserKind("Mozilla/5.0 (Windows NT 10.0) Chrome/120 Safari/537 Edg/120")).toBe("edge");
    expect(browserKind("Mozilla/5.0 (iPhone) Version/18 Mobile Safari/604")).toBe("safari");
    expect(browserKind("Mozilla/5.0 (iPhone) CriOS/120 Mobile Safari/604")).toBe("chrome");
  });
});

describe("school guess", () => {
  it("prefers what classmates connected, then known fixes, then the email", () => {
    expect(schoolSearchFor(null, "a@providenceschools.org", "providencepsd.instructure.com")).toBe("providencepsd.instructure.com");
    expect(schoolSearchFor(null, "a@providenceschools.org")).toBe("providencepsd.instructure.com");
    expect(schoolSearchFor(null, "a@students.seq.org")).toBe("sequoia.instructure.com");
    expect(schoolSearchFor("Stanford", "a@seq.org", "x.instructure.com")).toBe("Stanford");
    expect(schoolSearchFor(null, "maya@nuevaschool.org")).toBe("nuevaschool");
  });
  it("reads domains and skips personal mail", () => {
    expect(emailDomain("A@Students.NuevaSchool.org")).toBe("nuevaschool.org");
    expect(personalDomain("gmail.com")).toBe(true);
    expect(personalDomain("nuevaschool.org")).toBe(false);
  });
});

describe("connect reminder emails", () => {
  const base = { connected: false, isActive: true, emailOk: true, workspaceEmoji: null as string | null };
  it("are off unless the switch says everyone", () => {
    expect(remindersOn(null)).toBe(false);
    expect(remindersOn('{"everyone":false,"emails":["a@b.c"]}')).toBe(false);
    expect(remindersOn('{"everyone":true}')).toBe(true);
  });
  it("go out on day 1 and day 3, once each, only while not connected", () => {
    expect(reminderDue({ ...base, createdAt: new Date(NOW - 12 * 3600_000) }, NOW)).toBeNull();
    expect(reminderDue({ ...base, createdAt: new Date(NOW - 30 * 3600_000) }, NOW)).toBe("day1");
    expect(reminderDue({ ...base, createdAt: new Date(NOW - 30 * 3600_000), workspaceEmoji: withReminderSent(null, "day1", NOW) }, NOW)).toBeNull();
    expect(reminderDue({ ...base, createdAt: new Date(NOW - 3.5 * DAY) }, NOW)).toBe("day3");
    expect(reminderDue({ ...base, createdAt: new Date(NOW - 6 * DAY) }, NOW)).toBeNull();
    expect(reminderDue({ ...base, connected: true, createdAt: new Date(NOW - 30 * 3600_000) }, NOW)).toBeNull();
    expect(reminderDue({ ...base, emailOk: false, createdAt: new Date(NOW - 30 * 3600_000) }, NOW)).toBeNull();
  });
  it("say Docket never sees the password and link to the connect window", () => {
    for (const k of ["day1", "day3"] as const) {
      const { html } = connectReminderEmail(k, "Maya", "https://docketplanner.me");
      expect(html).toContain("never sees your Canvas password");
      expect(html).toContain("/today?connect=canvas");
    }
  });
});
