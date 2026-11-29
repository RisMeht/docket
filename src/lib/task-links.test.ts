import { describe, expect, it } from "vitest";
import { linkLabel, normalizeUrl, parseLinkInput, parseLinks, serializeLinks } from "./task-links";

describe("normalizeUrl", () => {
  it("adds https to bare links", () => {
    expect(normalizeUrl("docs.google.com/document/d/abc")).toBe("https://docs.google.com/document/d/abc");
  });
  it("keeps http(s) links", () => {
    expect(normalizeUrl(" http://example.com/a ")).toBe("http://example.com/a");
  });
  it("refuses other schemes and plain words", () => {
    expect(normalizeUrl("javascript:alert(1)")).toBeNull();
    expect(normalizeUrl("data:text/html,hi")).toBeNull();
    expect(normalizeUrl("homework")).toBeNull();
    expect(normalizeUrl("two words.com")).toBeNull();
    expect(normalizeUrl("")).toBeNull();
  });
});

describe("parseLinks / serializeLinks", () => {
  it("round-trips and drops unsafe entries", () => {
    const raw = serializeLinks([
      { id: "a", url: "quizlet.com/set/1", title: "  Vocab  " },
      { id: "b", url: "javascript:alert(1)", title: null },
    ]);
    expect(parseLinks(raw)).toEqual([{ id: "a", url: "https://quizlet.com/set/1", title: "Vocab" }]);
  });
  it("is empty for nothing, junk or no links", () => {
    expect(parseLinks(null)).toEqual([]);
    expect(parseLinks("{not json")).toEqual([]);
    expect(parseLinks('{"url":"x.com"}')).toEqual([]);
    expect(serializeLinks([])).toBeNull();
  });
});

describe("linkLabel", () => {
  it("uses the name you gave it", () => {
    expect(linkLabel({ url: "https://x.com", title: "Rubric" })).toBe("Rubric");
  });
  it("names well known places", () => {
    expect(linkLabel({ url: "https://docs.google.com/document/d/abc/edit", title: null })).toBe("Google Doc");
    expect(linkLabel({ url: "https://www.youtube.com/watch?v=1", title: null })).toBe("YouTube");
  });
  it("falls back to host and path", () => {
    expect(linkLabel({ url: "https://www.example.org/unit/3/", title: null })).toBe("example.org/unit/3");
  });
});

describe("parseLinkInput", () => {
  it("reads a bare link", () => {
    expect(parseLinkInput("quizlet.com/set/9")).toEqual({ url: "https://quizlet.com/set/9", title: null });
  });
  it("reads a name before or after the link", () => {
    expect(parseLinkInput("Lab rubric https://x.org/r")).toEqual({ url: "https://x.org/r", title: "Lab rubric" });
    expect(parseLinkInput("https://x.org/r Lab rubric")).toEqual({ url: "https://x.org/r", title: "Lab rubric" });
  });
  it("is null without a link", () => {
    expect(parseLinkInput("read chapter 4")).toBeNull();
    expect(parseLinkInput("   ")).toBeNull();
  });
});
