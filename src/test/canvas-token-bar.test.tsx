import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

let conn: Record<string, unknown> | null = null;
vi.mock("@/lib/hooks", () => ({ useMe: () => ({ data: { canvasConnection: conn }, mutate: async () => {} }) }));
vi.mock("next/navigation", () => ({ usePathname: () => "/today" }));
const { CanvasTokenBar } = await import("@/components/canvas-token-bar");

const base = { baseUrl: "https://nueva.instructure.com", canvasName: "Maya", createdAt: "2026-09-01T00:00:00Z" };
const now = Date.now();
const iso = (days: number) => new Date(now + days * 864e5).toISOString();

describe("the Canvas bar on every page", () => {
  it("an expired connection says so, with one red Reconnect button", () => {
    conn = { ...base, connectionSource: "token", tokenExpiresAt: iso(-2), lastSyncStatus: "success", lastSyncError: null, lastSyncedAt: iso(-2) };
    const html = renderToStaticMarkup(<CanvasTokenBar />);
    expect(html).toContain("Canvas stopped syncing");
    expect(html).toContain("Reconnect");
    expect(html).toContain("bg-danger");
    expect(html).not.toContain("Fix");
    expect(html).not.toContain("Try again");
  });

  it("a key ending within 5 days is a calm heads-up with Reconnect and Remind me tomorrow", () => {
    conn = { ...base, connectionSource: "token", tokenExpiresAt: iso(3), lastSyncStatus: "success", lastSyncError: null, lastSyncedAt: iso(0) };
    const html = renderToStaticMarkup(<CanvasTokenBar />);
    expect(html).toMatch(/Your Canvas connection ends (tomorrow|\w+day)/);
    expect(html).toContain("Reconnect");
    expect(html).toContain("Remind me tomorrow");
    expect(html).toContain('role="status"');
    expect(html).not.toContain("canvas-alert-ping");
  });

  it("a healthy connection shows nothing", () => {
    conn = { ...base, connectionSource: "token", tokenExpiresAt: iso(60), lastSyncStatus: "success", lastSyncError: null, lastSyncedAt: iso(0) };
    expect(renderToStaticMarkup(<CanvasTokenBar />)).toBe("");
  });

  it("a failing sync offers Try again next to Reconnect", () => {
    conn = { ...base, connectionSource: "extension", lastSyncStatus: "error", lastSyncError: "Canvas is down (502)", lastSyncedAt: iso(-1) };
    const html = renderToStaticMarkup(<CanvasTokenBar />);
    expect(html).toContain("Canvas sync is failing");
    expect(html).toContain("Try again");
    expect(html).toContain("Reconnect");
  });
});
