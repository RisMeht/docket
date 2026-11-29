import { describe, expect, it } from "vitest";
import { dedupeUpdates, groupUpdates, summarizeCounts, updateCounts, type Update } from "@/lib/inbox-updates";

const u = (o: Partial<Update> & { id: string }): Update => ({ kind: "grade", assignmentId: o.id, courseId: "c1", at: "2026-11-28T18:00:00Z", title: o.id, detail: null, ...o });
const NOW = Date.parse("2026-11-28T20:00:00Z");

describe("inbox updates", () => {
  it("drops the same grade seen twice", () => {
    expect(dedupeUpdates([u({ id: "a" }), u({ id: "s", assignmentId: "a", kind: "regrade" }), u({ id: "b" })]).map((x) => x.id)).toEqual(["a", "b"]);
  });

  it("folds one class's grades on one day into one row, keeps actionable ones apart", () => {
    const days = groupUpdates(
      [
        u({ id: "a" }),
        u({ id: "b", at: "2026-11-28T17:00:00Z" }),
        u({ id: "c", courseId: "c2" }),
        u({ id: "m", kind: "missing" }),
        u({ id: "y", at: "2026-11-27T17:00:00Z" }),
      ],
      "America/Los_Angeles",
      NOW,
    );
    expect(days.map((d) => d.label)).toEqual(["Today", "Yesterday"]);
    const today = days[0].entries;
    expect(today).toHaveLength(3);
    const g1 = today.find((e) => e.type === "grades" && e.courseId === "c1");
    expect(g1 && g1.type === "grades" ? g1.items.map((x) => x.id) : null).toEqual(["a", "b"]);
  });

  it("summarizes the week, missing first", () => {
    const counts = updateCounts([u({ id: "a" }), u({ id: "b", kind: "regrade" }), u({ id: "m", kind: "missing" }), u({ id: "old", at: "2026-11-01T00:00:00Z" })], NOW);
    expect(summarizeCounts(counts)).toBe("1 marked missing · 2 grades back");
  });
});
