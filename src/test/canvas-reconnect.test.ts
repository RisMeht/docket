import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { connectWithExtension, type BridgeWindow } from "@/lib/canvas/extension-connect";
import { connectHref } from "@/lib/canvas/connect-store";

function fakeWindow() {
  const posted: Record<string, unknown>[] = [];
  const w = {
    location: { origin: "https://docketplanner.me" },
    addEventListener: () => {},
    removeEventListener: () => {},
    postMessage: (msg: unknown) => { posted.push(msg as Record<string, unknown>); },
  } satisfies BridgeWindow;
  return { w, posted };
}

describe("reconnecting through the extension", () => {
  it("asks for a quiet renew only when reconnecting", () => {
    const a = fakeWindow();
    const stopA = connectWithExtension(a.w, "nueva.instructure.com", () => {}, { renew: true });
    expect(a.posted[0]).toMatchObject({ type: "CONNECT_CANVAS", host: "nueva.instructure.com", renew: true });
    stopA();
    const b = fakeWindow();
    const stopB = connectWithExtension(b.w, "nueva.instructure.com", () => {});
    expect(b.posted[0]).not.toHaveProperty("renew");
    stopB();
  });

  it("extension 1.2 skips the Allow card only for a school allowed before, logged in", () => {
    const bg = readFileSync("extension/background.js", "utf8");
    expect(bg).toMatch(/msg\.renew === true && signedIn === true && \(await allowedBefore\(host\)\)/);
    expect(bg).toMatch(/rememberAllowed\(p\.host\)/);
    const bridge = readFileSync("extension/docket-bridge.js", "utf8");
    expect(bridge).toContain('"renew"');
    expect(bridge).toMatch(/renew: data\.renew === true/);
  });
});

describe("the one connect window", () => {
  it("builds the deep link emails and the assistant use", () => {
    expect(connectHref()).toBe("/today?connect=canvas");
    expect(connectHref("/settings?tab=canvas")).toBe("/settings?tab=canvas&connect=canvas");
  });

  it("no Connect Canvas button sends students off to a different flow", () => {
    for (const f of ["src/components/canvas-connection-notice.tsx", "src/app/(app)/courses/page.tsx", "src/app/(app)/grades/page-client.tsx", "src/components/assignment/submission-history.tsx", "src/components/canvas-token-bar.tsx"]) {
      const src = readFileSync(f, "utf8");
      expect(src, f).not.toMatch(/settings\?tab=(connections|canvas)/);
      expect(src, f).not.toContain("CanvasConnectFields");
    }
  });
});
