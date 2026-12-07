import { describe, expect, it } from "vitest";
import { decodeEntities, htmlToPlain } from "@/lib/html-text";

describe("decodeEntities", () => {
  it("turns Canvas entities into plain text", () => {
    expect(decodeEntities("Lab &amp; quiz")).toBe("Lab & quiz");
    expect(decodeEntities("Don&#39;t forget &quot;Unit 4&quot;")).toBe(`Don't forget "Unit 4"`);
    expect(decodeEntities("Caf&#xE9; &lt;3")).toBe("Café <3");
  });
  it("decodes once, never twice", () => {
    expect(decodeEntities("&amp;lt;b&amp;gt;")).toBe("&lt;b&gt;");
  });
  it("leaves unknown or broken entities alone", () => {
    expect(decodeEntities("R&D and &bogus; and &#0;")).toBe("R&D and &bogus; and &#0;");
  });
});

describe("htmlToPlain", () => {
  it("drops tags, decodes and collapses spaces", () => {
    expect(htmlToPlain("<p>Bring a&nbsp;calculator &amp; notes</p>\n<p>Thanks</p>")).toBe("Bring a calculator & notes Thanks");
    expect(htmlToPlain(null)).toBe("");
  });
});
