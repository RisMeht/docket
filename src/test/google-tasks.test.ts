import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/prisma", () => ({ prisma: {} }));

describe("Google Tasks import", () => {
  it("asks Google only to read tasks", async () => {
    process.env.GOOGLE_CLIENT_ID = "id";
    process.env.GOOGLE_CLIENT_SECRET = "secret";
    const { buildGoogleTasksAuthUrl } = await import("@/lib/google-tasks");
    const scope = new URL(buildGoogleTasksAuthUrl("https://x.test/cb", "tasks.abc")).searchParams.get("scope")!;
    expect(scope).toContain("https://www.googleapis.com/auth/tasks.readonly");
    expect(scope).not.toMatch(/auth\/tasks(\s|$)/);
  });

  it("keeps a Google due date on the same day, at 11:59 PM where the student is", async () => {
    const { googleDue } = await import("@/lib/google-tasks");
    const { DateTime } = await import("luxon");
    const d = googleDue("2026-12-20T00:00:00.000Z", "America/Los_Angeles")!;
    const local = DateTime.fromJSDate(d).setZone("America/Los_Angeles");
    expect(local.toISODate()).toBe("2026-12-20");
    expect(local.hour).toBe(23);
    expect(googleDue(undefined, "America/Los_Angeles")).toBeNull();
  });
});
