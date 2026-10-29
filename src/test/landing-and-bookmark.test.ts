import { describe, expect, it } from "vitest";
import { parseCanvasLines } from "@/components/landing/chapters";
import { bookmarkletHref, isCanvasTokenMessage } from "@/lib/canvas/bookmarklet";

describe("landing sorter", () => {
  it("dates and sorts Canvas-style lines, keeping odd ones under Someday", () => {
    // Wednesday
    const items = parseCanvasLines("Bio: Lab, due Friday\nEnglish: Essay, due tomorrow\nHistory: Notes, due today\nrandom line", 3);
    expect(items.map((i) => [i.cls, i.offset])).toEqual([["History", 0], ["English", 1], ["Bio", 2], ["Class", 99]]);
    expect(items[3].title).toBe("random line");
  });
  it("puts a weekday matching today a week out", () => {
    expect(parseCanvasLines("Calc: Set, due Wednesday", 3)[0].offset).toBe(7);
  });
});

describe("Connect Docket bookmark", () => {
  it("is a single line of valid JavaScript aimed at this Docket", () => {
    const href = bookmarkletHref("https://test.docketplanner.me");
    expect(href.startsWith("javascript:")).toBe(true);
    const code = decodeURIComponent(href.slice("javascript:".length));
    expect(code).not.toContain("\n");
    expect(code).toContain('"https://test.docketplanner.me"');
    expect(() => new Function(code)).not.toThrow();
  });
  it("recognises only its own messages", () => {
    expect(isCanvasTokenMessage({ source: "docket-canvas-token", token: "1~x" })).toBe(true);
    expect(isCanvasTokenMessage({ source: "other" })).toBe(false);
    expect(isCanvasTokenMessage(null)).toBe(false);
  });
});

describe("Connect Docket script", () => {
  it("accepts the token Canvas returns as visible_token", async () => {
    const { bookmarkletScript } = await import("@/lib/canvas/bookmarklet");
    const code = bookmarkletScript("https://docketplanner.me");
    expect(code).toContain("visible_token");
    expect(() => new Function(code)).not.toThrow();
  });
});

describe("streaming text", () => {
  it("never shows half-written links or bare bullets", async () => {
    const { settleStreaming } = await import("@/components/agent/chat-parse");
    expect(settleStreaming("Start here:\n- [Gatsby Response]")).toBe("Start here:\n");
    expect(settleStreaming("Start here:\n- [Gatsby Response](#a:12")).toBe("Start here:\n");
    expect(settleStreaming("Start here:\n- ")).toBe("Start here:\n");
    expect(settleStreaming("- [Gatsby](#a:12) due Fri")).toBe("- [Gatsby](#a:12) due Fri");
    expect(settleStreaming("an [aside] here")).toBe("an [aside] here");
  });
});
