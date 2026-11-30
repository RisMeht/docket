import { describe, expect, it } from "vitest";
import { parseBlocks, plainText } from "@/lib/rich-text";

describe("rich text", () => {
  it("groups bullets, numbers and paragraphs", () => {
    const b = parseBlocks("Hi there\nsecond line\n\n- one\n- two\n1. first\n2. second");
    expect(b.map((x) => x.kind)).toEqual(["p", "ul", "ol"]);
    expect(b[0]).toEqual({ kind: "p", lines: ["Hi there", "second line"] });
  });
  it("flattens formatting for pushes", () => {
    expect(plainText("**Big** news, see [this](https://x.y)\n- a")).toBe("Big news, see this\n• a");
  });
});
