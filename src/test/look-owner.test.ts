import { describe, expect, it } from "vitest";
import { PERSONAL_KEYS, lookOwnerAction } from "@/lib/look-owner";

const DAY = 24 * 60 * 60 * 1000;
const now = Date.parse("2026-12-16T18:00:00Z");

describe("whose look is on this browser", () => {
  it("keeps the same person's choices, across their own workspaces", () => {
    expect(lookOwnerAction({ owner: "u1", mine: ["u1"], hasLocal: true, accountHasLook: true, now })).toBe("keep");
    expect(lookOwnerAction({ owner: "ws-a", mine: ["group", "ws-a", "ws-b"], hasLocal: true, accountHasLook: false, now })).toBe("keep");
  });

  it("clears another person's choices when a different account signs in", () => {
    expect(lookOwnerAction({ owner: "u1", mine: ["u2"], hasLocal: true, accountHasLook: false, now })).toBe("reset");
    expect(lookOwnerAction({ owner: "u1", mine: ["u2"], hasLocal: true, accountHasLook: true, now })).toBe("reset");
  });

  it("a brand-new account never adopts a look that was already in the browser", () => {
    expect(lookOwnerAction({ owner: null, mine: ["new"], hasLocal: true, accountHasLook: false, createdAt: new Date(now - 60_000).toISOString(), now })).toBe("reset");
  });

  it("browsers from before owners were tracked keep working for existing students", () => {
    expect(lookOwnerAction({ owner: null, mine: ["old"], hasLocal: true, accountHasLook: false, createdAt: new Date(now - 30 * DAY).toISOString(), now })).toBe("keep");
    expect(lookOwnerAction({ owner: null, mine: ["old"], hasLocal: true, accountHasLook: true, createdAt: new Date(now - 60_000).toISOString(), now })).toBe("keep");
    expect(lookOwnerAction({ owner: null, mine: ["x"], hasLocal: false, accountHasLook: false, now })).toBe("keep");
  });

  it("leaves device facts alone", () => {
    for (const k of ["docket-outbox", "docket-scans", "docket-push-state", "docket-install-dismissed", "docket-scan-session"]) expect(PERSONAL_KEYS).not.toContain(k);
    expect(PERSONAL_KEYS).toContain("docket-theme");
    expect(PERSONAL_KEYS).toContain("docket-wellbeing");
  });
});
