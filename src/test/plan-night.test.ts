import { describe, expect, it } from "vitest";
import { pickForTonight } from "@/lib/plan-night";

const it_ = (key: string, estimate: number | null) => ({ key, estimate });

describe("Plan my night", () => {
  it("keeps the most pressing things that fit, with breaks between", () => {
    expect(pickForTonight([it_("late", 60), it_("tomorrow", 45), it_("friday", 30)], 110)).toEqual(["late", "tomorrow"]);
    expect(pickForTonight([it_("late", 60), it_("tomorrow", 45), it_("friday", 30)], 110, 0)).toEqual(["late", "tomorrow"]);
  });
  it("skips something too long and fills with what still fits", () => {
    expect(pickForTonight([it_("essay", 120), it_("quiz", 20), it_("reading", 30)], 60)).toEqual(["quiz", "reading"]);
  });
  it("counts 30 minutes for anything without an estimate", () => {
    expect(pickForTonight([it_("a", null), it_("b", null), it_("c", null)], 70)).toEqual(["a", "b"]);
  });
  it("makes a start on the top item when nothing fits whole", () => {
    expect(pickForTonight([it_("essay", 180)], 45)).toEqual(["essay"]);
    expect(pickForTonight([], 45)).toEqual([]);
    expect(pickForTonight([it_("a", 10)], 0)).toEqual([]);
  });
  it("stops at eight", () => {
    expect(pickForTonight(Array.from({ length: 12 }, (_, i) => it_(`t${i}`, 5)), 600)).toHaveLength(8);
  });
});
