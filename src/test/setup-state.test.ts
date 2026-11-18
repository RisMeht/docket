import { describe, expect, it } from "vitest";
import { needsSetup, setupStateOf, withSetupState, SETUP_GATE_FROM } from "@/lib/setup-state";

const fresh = new Date(SETUP_GATE_FROM + 3_600_000);
const old = new Date(SETUP_GATE_FROM - 86_400_000);

describe("setup gate", () => {
  it("holds new accounts without Canvas until setup is saved", () => {
    expect(needsSetup({ createdAt: fresh, workspaceEmoji: null }, false)).toBe(true);
    expect(needsSetup({ createdAt: fresh, workspaceEmoji: withSetupState(null, "skipped") }, false)).toBe(false);
  });
  it("never holds a connected account or an older one", () => {
    expect(needsSetup({ createdAt: fresh, workspaceEmoji: null }, true)).toBe(false);
    expect(needsSetup({ createdAt: old, workspaceEmoji: null }, false)).toBe(false);
  });
  it("keeps other settings (the saved look) intact", () => {
    const raw = JSON.stringify({ look: { theme: "dark" } });
    const next = withSetupState(raw, "connected");
    expect(JSON.parse(next).look).toEqual({ theme: "dark" });
    expect(setupStateOf(next)).toBe("connected");
    expect(setupStateOf("not json")).toBe(null);
  });
});
