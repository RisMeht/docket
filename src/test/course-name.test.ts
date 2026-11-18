import { describe, expect, it } from "vitest";
import { friendlyCourseName } from "@/lib/course-name";

describe("friendlyCourseName", () => {
  it.each([
    ["HIST101A - History 9 - World to 1500 A - 6 - Block 5", "History 9"],
    ["CS280 - Computer Vision - Fall", "Computer Vision"],
    ["MATH205A - Core Math Intensive Y - A - 1 - Block 3", "Core Math Intensive Y"],
    ["English 9 | Blocks 6, 7, 8", "English 9"],
    ["DCI104A - Design, Create, Innovate", "Design, Create, Innovate"],
    ["SPAN201A - Spanish 2A - B", "Spanish 2A"],
    ["AP Biology", "AP Biology"],
    ["CHEM101 Fall 2026", "CHEM101 Fall 2026"],
    ["F26-VK-CMI-X", "F26-VK-CMI-X"],
    ["9th Quest 2026", "9th Quest 2026"],
  ])("%s → %s", (input, out) => {
    expect(friendlyCourseName(input, input)).toBe(out);
  });
});
