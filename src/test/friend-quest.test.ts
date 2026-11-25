import { describe, expect, it } from "vitest";
import { FRIEND_QUEST, friendQuest, workDoneSince } from "@/lib/friends-rules";

describe("friend quests", () => {
  const events = [
    { day: "2026-11-22", kind: "assignment", xp: 20 }, // last week
    { day: "2026-11-23", kind: "assignment", xp: 20 },
    { day: "2026-11-24", kind: "task", xp: 10 },
    { day: "2026-11-24", kind: "quest", xp: 10 }, // not work
    { day: "2026-11-24", kind: "task", xp: 0 }, // undone
  ];
  it("counts this week's finished work only", () => {
    expect(workDoneSince(events, "2026-11-23")).toBe(2);
  });
  it("adds both sides and knows when it's paid", () => {
    const q = friendQuest(7, 5, ["2026-11-16"], "2026-11-23");
    expect(q.done).toBe(12);
    expect(q.complete).toBe(true);
    expect(q.paid).toBe(false);
    expect(friendQuest(1, 1, ["2026-11-23"], "2026-11-23").paid).toBe(true);
    expect(FRIEND_QUEST.target).toBeGreaterThan(0);
  });
});
