import { describe, expect, it } from "vitest";
import { studyTier } from "@/lib/ai-tier";

describe("assistant model tier", () => {
  it("keeps everyday asks on the fast model", () => {
    for (const q of ["what's due tomorrow?", "mark the lab done", "background", "yes please", "open grades"]) expect(studyTier(q)).toBe("fast");
  });
  it("sends study work to the deeper model", () => {
    for (const q of ["make me a study plan for this week", "can u give me some practice questions for my spanish quiz", "quiz me on chapter 4", "explain photosynthesis", "help me study for my bio test"]) expect(studyTier(q)).toBe("deep");
  });
});
