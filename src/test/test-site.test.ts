import { describe, expect, it, vi } from "vitest";

const host = { value: "docketplanner.me" };
vi.mock("next/headers", () => ({ headers: async () => new Headers({ host: host.value }) }));

const { isTestSiteHost } = await import("@/lib/test-site");
const { default: robots } = await import("@/app/robots");
const { PRIVATE_PREVIEW } = await import("@/lib/preview");

describe("open test site", () => {
  it("knows the test host and previews, never the live site", () => {
    expect(isTestSiteHost("test.docketplanner.me")).toBe(true);
    expect(isTestSiteHost("TEST.docketplanner.me:443")).toBe(true);
    expect(isTestSiteHost("docket-git-staging-abc.vercel.app")).toBe(true);
    expect(isTestSiteHost("docketplanner.me")).toBe(false);
    expect(isTestSiteHost("docket-self.vercel.app")).toBe(false);
  });

  it("disallows everything in robots.txt on the test host only", async () => {
    host.value = "test.docketplanner.me";
    expect(await robots()).toEqual({ rules: { userAgent: "*", disallow: ["/"] } });
    host.value = "docketplanner.me";
    const live = await robots();
    expect(live.sitemap).toBe("https://docketplanner.me/sitemap.xml");
    expect(JSON.stringify(live.rules)).toContain('"allow":["/"]');
  });

  it("no longer locks the test site to a few accounts", () => {
    expect(PRIVATE_PREVIEW).toBe(false);
  });
});
