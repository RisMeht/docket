import { describe, expect, it } from "vitest";
import { findTodos } from "@/lib/announcement-todos";

// Posted Monday Nov 23, 2026, read the same day.
const posted = new Date(2026, 10, 23, 9, 0);
const now = new Date(2026, 10, 23, 12, 0);

describe("findTodos", () => {
  it("finds a quiz on a weekday, read from the post date", () => {
    const t = findTodos("<p>Reminder: quiz on Friday over chapter 4. Bring your lab notebook tomorrow.</p>", posted, now);
    expect(t.map((x) => x.due.getDate())).toEqual([27, 24]);
    expect(t[0].title).toMatch(/^Reminder: quiz on Friday/);
  });
  it("reads written dates and skips sentences with no ask", () => {
    const t = findTodos("<p>Great job everyone!</p><p>The essay draft is due Dec 4.</p><p>See you Dec 5 at the game.</p>", posted, now);
    expect(t).toHaveLength(1);
    expect(t[0].due.getMonth()).toBe(11);
    expect(t[0].due.getDate()).toBe(4);
  });
  it("ignores dates already past and empty posts", () => {
    expect(findTodos("<p>The test was due Nov 2.</p>", posted, now)).toEqual([]);
    expect(findTodos(null, posted, now)).toEqual([]);
  });
});
