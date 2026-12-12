import { describe, expect, it } from "vitest";
import { draftFromShare, setQuickAddDraft, takeQuickAddDraft } from "@/lib/quick-add-draft";
import { dockShouldHide } from "@/lib/dock-scroll";
import { shouldNudgePush } from "@/lib/push-nudge";

describe("sharing to Docket", () => {
  it("uses the title as the task and keeps the link", () => {
    expect(draftFromShare({ title: "Lab report rubric", text: "", url: "https://example.edu/rubric" })).toEqual({ text: "Lab report rubric", notes: undefined, url: "https://example.edu/rubric" });
  });
  it("pulls a link out of the text when there's no url", () => {
    expect(draftFromShare({ text: "Read this before Friday https://example.com/a?b=1" })).toEqual({ text: "Read this before Friday", notes: undefined, url: "https://example.com/a?b=1" });
  });
  it("first line is the task, the rest notes", () => {
    expect(draftFromShare({ text: "Study for quiz\nchapters 3 and 4" })).toEqual({ text: "Study for quiz", notes: "chapters 3 and 4", url: undefined });
  });
  it("a bare link becomes a task named after its site", () => {
    expect(draftFromShare({ url: "https://www.khanacademy.org/x" })?.text).toBe("www.khanacademy.org");
  });
  it("nothing shared, nothing to do", () => {
    expect(draftFromShare({ title: " ", text: "", url: "" })).toBeNull();
  });
  it("a draft is taken once", () => {
    setQuickAddDraft({ text: "x" });
    expect(takeQuickAddDraft()).toEqual({ text: "x" });
    expect(takeQuickAddDraft()).toBeNull();
  });
});

describe("dock tucks on scroll", () => {
  it("hides scrolling down, shows scrolling up or near the top", () => {
    expect(dockShouldHide(200, 230, 2000)).toBe(true);
    expect(dockShouldHide(230, 200, 2000)).toBe(false);
    expect(dockShouldHide(100, 20, 2000)).toBe(false);
  });
  it("ignores jitter and the rubber band at the bottom", () => {
    expect(dockShouldHide(200, 204, 2000)).toBeNull();
    expect(dockShouldHide(1950, 1990, 2000)).toBeNull();
  });
});

describe("push opt-in timing", () => {
  const now = Date.now();
  const ok = { standalone: true, state: "off", asked: false, firstOpen: now - 2 * 86400_000, now };
  it("asks in the installed app after day one, once", () => {
    expect(shouldNudgePush(ok)).toBe(true);
    expect(shouldNudgePush({ ...ok, asked: true })).toBe(false);
  });
  it("never on the first day, in a browser tab, or when already on/denied", () => {
    expect(shouldNudgePush({ ...ok, firstOpen: now - 3600_000 })).toBe(false);
    expect(shouldNudgePush({ ...ok, firstOpen: null })).toBe(false);
    expect(shouldNudgePush({ ...ok, standalone: false })).toBe(false);
    expect(shouldNudgePush({ ...ok, state: "on" })).toBe(false);
    expect(shouldNudgePush({ ...ok, state: "denied" })).toBe(false);
  });
});
