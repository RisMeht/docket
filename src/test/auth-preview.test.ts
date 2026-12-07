import { describe, expect, it } from "vitest";
import { dueLabel, firstName, greetingFor, seededAvatar, todayLabel } from "@/lib/auth-preview";

describe("auth preview", () => {
  it("greets by time of day", () => {
    expect(greetingFor(4)).toBe("Good evening");
    expect(greetingFor(5)).toBe("Good morning");
    expect(greetingFor(11)).toBe("Good morning");
    expect(greetingFor(12)).toBe("Good afternoon");
    expect(greetingFor(17)).toBe("Good evening");
    expect(greetingFor(23)).toBe("Good evening");
  });

  it("takes the first name, capitalized and capped", () => {
    expect(firstName("  rishaan mehta ")).toBe("Rishaan");
    expect(firstName("")).toBe("");
    expect(firstName("   ")).toBe("");
    expect(firstName("x".repeat(60))).toHaveLength(24);
  });

  it("labels due dates from today", () => {
    const sunday = new Date(2026, 11, 6, 19, 30);
    expect(todayLabel(sunday)).toBe("Sunday, December 6");
    expect(dueLabel(0, sunday)).toBe("Due tonight");
    expect(dueLabel(1, sunday)).toBe("Due tomorrow");
    expect(dueLabel(4, sunday)).toBe("Due Thursday");
    // Across a month end.
    expect(dueLabel(3, new Date(2026, 11, 30))).toBe("Due Saturday");
  });

  it("seeds the same avatar for the same name, any case", () => {
    expect(seededAvatar("Maya")).toEqual(seededAvatar("maya"));
    expect(seededAvatar("Maya")).not.toEqual(seededAvatar("Jordan"));
    expect(seededAvatar("Maya").beard).toBeNull();
  });
});
