import { describe, expect, it } from "vitest";
import { checkMessage, CHAT_MAX } from "@/lib/chat-filter";

const ok = (s: string) => checkMessage(s).ok;
const text = (s: string) => {
  const r = checkMessage(s);
  return r.ok ? r.text : null;
};

describe("chat filter", () => {
  it("lets normal messages through untouched", () => {
    expect(text("Did you finish the chem lab? Class assignment due Friday")).toBe("Did you finish the chem lab? Class assignment due Friday");
    expect(text("Scunthorpe passes the bass assessment")).toBe("Scunthorpe passes the bass assessment");
  });
  it("masks everyday swears", () => {
    expect(text("this is shit")).toBe("this is s***");
    expect(text("what the FUUUCK")).toBe("what the F*****");
    expect(text("sh1t happens")).toBe("s*** happens");
  });
  it("refuses slurs, sexual content and self-harm taunts, even disguised", () => {
    for (const s of ["you're a f4ggot", "send nudes", "kill yourself", "k.y.s", "KYS lol", "r e t a r d", "go d1e"]) expect(ok(s)).toBe(false);
  });
  it("refuses empty and over-long messages", () => {
    expect(ok("   ")).toBe(false);
    expect(ok("a".repeat(CHAT_MAX + 1))).toBe(false);
    expect(text("hi\n\n\n\n\nthere")).toBe("hi\n\nthere");
  });
});
