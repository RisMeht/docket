import { describe, expect, it } from "vitest";
import { NOTECARD_MAX_CHARS, assignmentDeckId, notecardSource, notecardText } from "@/lib/notecards";

describe("notecards from an assignment", () => {
  it("turns Canvas HTML into plain lines", () => {
    expect(notecardText("<p>Photosynthesis &amp; respiration</p><ul><li>ATP</li><li>Glucose</li></ul><script>x()</script>")).toBe("Photosynthesis & respiration\nATP\nGlucose");
  });

  it("refuses an empty or tiny description with no notes", () => {
    expect(notecardSource(null, null)).toBeNull();
    expect(notecardSource("<p></p>", "")).toBeNull();
    expect(notecardSource("<p>Read ch. 4</p>", null)).toBeNull();
  });

  it("uses notes alone when there are no instructions", () => {
    const s = notecardSource(null, "Mitosis: cell division into two identical cells. Meiosis: makes four gametes.");
    expect(s?.text.startsWith("My notes:")).toBe(true);
  });

  it("keeps long material under the limit and says it was trimmed", () => {
    const long = "<p>" + "The mitochondria is the powerhouse of the cell. ".repeat(600) + "</p>";
    const s = notecardSource(long, "Remember: ATP synthase spins. ".repeat(300))!;
    expect(s.text.length).toBeLessThanOrEqual(NOTECARD_MAX_CHARS + 60);
    expect(s.trimmed).toBe(true);
    expect(s.text).toContain("My notes:");
  });

  it("gives each assignment one deck id", () => {
    expect(assignmentDeckId("cmabc123")).toBe("a-cmabc123");
    expect(assignmentDeckId("x".repeat(60)).length).toBe(40);
  });
});
