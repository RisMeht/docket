import { describe, expect, it } from "vitest";
import { isStaleBuildError } from "@/lib/stale-build";

describe("stale build errors", () => {
  it("spots code that failed to load after a deploy", () => {
    expect(isStaleBuildError(Object.assign(new Error("x"), { name: "ChunkLoadError" }))).toBe(true);
    expect(isStaleBuildError(new Error("Failed to load chunk /_next/static/immutable/chunks/139yo0qis60fb.js from module 4521"))).toBe(true);
    expect(isStaleBuildError(new TypeError("Failed to fetch dynamically imported module: https://docketplanner.me/_next/static/chunks/a.js"))).toBe(true);
    expect(isStaleBuildError(new TypeError("Importing a module script failed."))).toBe(true);
    expect(isStaleBuildError(new Error("Loading CSS chunk 12 failed"))).toBe(true);
  });
  it("leaves real bugs and server errors alone", () => {
    expect(isStaleBuildError(new TypeError("Cannot read properties of undefined (reading 'map')"))).toBe(false);
    expect(isStaleBuildError(new Error("An error occurred in the Server Components render."))).toBe(false);
    expect(isStaleBuildError(null)).toBe(false);
  });
});

import { isConnectionBlip } from "@/lib/prisma";
import { renderToString } from "react-dom/server";
import { createElement } from "react";
import { CanvasHtml } from "@/components/canvas-html";

describe("other causes of the error screen", () => {
  it("retries only connection blips, not real query errors", () => {
    expect(isConnectionBlip(new Error("Client network socket disconnected before secure TLS connection was established"))).toBe(true);
    expect(isConnectionBlip(Object.assign(new Error("x"), { code: "P1001" }))).toBe(true);
    expect(isConnectionBlip(Object.assign(new Error("Unique constraint failed"), { code: "P2002" }))).toBe(false);
  });
  it("server-renders Canvas HTML without crashing (it fills in in the browser)", () => {
    expect(() => renderToString(createElement(CanvasHtml, { html: "<p>Hi <a href='x'>there</a></p>", className: "canvas-content" }))).not.toThrow();
  });
});
