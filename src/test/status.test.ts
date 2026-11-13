import { describe, expect, it } from "vitest";
import { classifyAssignment, type ClassifiableAssignment } from "@/lib/status";

const TZ = "America/New_York";
// A fixed "now": Wednesday, June 11 2025, 14:00 UTC == 10:00 America/New_York
const NOW = new Date("2025-06-11T14:00:00.000Z");

function base(overrides: Partial<ClassifiableAssignment> = {}): ClassifiableAssignment {
  return {
    dueAt: null,
    submissionTypes: ["online_upload"],
    submissionStatus: "unsubmitted",
    excused: false,
    missingFlag: false,
    completedOverride: null,
    ...overrides,
  };
}

describe("classifyAssignment", () => {
  it("has no due date -> no_due_date, never overdue", () => {
    const a = base({ dueAt: null });
    expect(classifyAssignment(a, TZ, NOW)).toBe("no_due_date");
  });

  it("due date far in the past with no due date field stays no_due_date", () => {
    // sanity: explicit null due date always wins regardless of anything else
    const a = base({ dueAt: null, missingFlag: true });
    expect(classifyAssignment(a, TZ, NOW)).toBe("no_due_date");
  });

  it("due later today -> due_today", () => {
    const a = base({ dueAt: new Date("2025-06-11T23:59:00.000Z") }); // 19:59 EDT, same day
    expect(classifyAssignment(a, TZ, NOW)).toBe("due_today");
  });

  it("due earlier today (time already passed) and not submitted -> overdue", () => {
    const a = base({ dueAt: new Date("2025-06-11T13:00:00.000Z") }); // 09:00 EDT, before "now"
    expect(classifyAssignment(a, TZ, NOW)).toBe("overdue");
  });

  it("due earlier today with Canvas's missing flag -> missing", () => {
    const a = base({ dueAt: new Date("2025-06-11T13:00:00.000Z"), missingFlag: true });
    expect(classifyAssignment(a, TZ, NOW)).toBe("missing");
  });

  it("due earlier today with nothing to submit stays due_today", () => {
    const a = base({ dueAt: new Date("2025-06-11T13:00:00.000Z"), submissionTypes: ["none"] });
    expect(classifyAssignment(a, TZ, NOW)).toBe("due_today");
  });

  it("due tomorrow -> upcoming", () => {
    const a = base({ dueAt: new Date("2025-06-12T14:00:00.000Z") });
    expect(classifyAssignment(a, TZ, NOW)).toBe("upcoming");
  });

  it("submitted and past due -> completed, not overdue", () => {
    const a = base({
      dueAt: new Date("2025-06-01T14:00:00.000Z"),
      submissionStatus: "submitted",
    });
    expect(classifyAssignment(a, TZ, NOW)).toBe("completed");
  });

  it("graded and past due -> completed", () => {
    const a = base({
      dueAt: new Date("2025-06-01T14:00:00.000Z"),
      submissionStatus: "graded",
    });
    expect(classifyAssignment(a, TZ, NOW)).toBe("completed");
  });

  it("excused and past due, unsubmitted -> excused, not missing/overdue", () => {
    const a = base({
      dueAt: new Date("2025-06-01T14:00:00.000Z"),
      excused: true,
      missingFlag: false,
    });
    expect(classifyAssignment(a, TZ, NOW)).toBe("excused");
  });

  it("Canvas flags missing -> missing (authoritative over our own date math)", () => {
    const a = base({
      dueAt: new Date("2025-06-01T14:00:00.000Z"),
      missingFlag: true,
    });
    expect(classifyAssignment(a, TZ, NOW)).toBe("missing");
  });

  it("past due, unsubmitted, submittable type, Canvas hasn't flagged missing -> overdue", () => {
    const a = base({
      dueAt: new Date("2025-06-01T14:00:00.000Z"),
      missingFlag: false,
      submissionTypes: ["online_text_entry"],
    });
    expect(classifyAssignment(a, TZ, NOW)).toBe("overdue");
  });

  it("nothing to submit, due before the clean-slate cutoff -> counts as done", () => {
    expect(classifyAssignment(base({ dueAt: new Date("2026-10-22T19:10:00Z"), submissionTypes: ["none"] }), TZ, new Date("2026-11-20T18:00:00Z"))).toBe("completed");
    // Unticking it brings it back as missing.
    expect(classifyAssignment(base({ dueAt: new Date("2026-10-22T19:10:00Z"), submissionTypes: ["none"], completedOverride: false }), TZ, new Date("2026-11-20T18:00:00Z"))).toBe("overdue");
  });

  it("nothing to submit, due after the cutoff and past due -> overdue until marked done", () => {
    const later = new Date("2026-12-01T18:00:00Z");
    expect(classifyAssignment(base({ dueAt: new Date("2026-11-20T18:00:00Z"), submissionTypes: ["none"] }), TZ, later)).toBe("overdue");
    expect(classifyAssignment(base({ dueAt: new Date("2026-11-14T18:00:00Z"), submissionTypes: ["not_graded"] }), TZ, later)).toBe("overdue");
    expect(classifyAssignment(base({ dueAt: new Date("2026-11-14T18:00:00Z"), submissionTypes: [] }), TZ, later)).toBe("overdue");
    expect(classifyAssignment(base({ dueAt: new Date("2026-11-14T18:00:00Z"), submissionTypes: ["none"], completedOverride: true }), TZ, later)).toBe("completed");
  });

  it("nothing to submit, past due yesterday (before the cutoff) -> done", () => {
    const a = base({ dueAt: new Date("2025-06-10T14:00:00.000Z"), submissionTypes: ["none"] });
    expect(classifyAssignment(a, TZ, NOW)).toBe("completed");
    expect(classifyAssignment({ ...a, completedOverride: true }, TZ, NOW)).toBe("completed");
  });

  it("nothing to submit or not graded, past due before the cutoff -> done", () => {
    const due = new Date("2025-05-30T14:00:00.000Z");
    expect(classifyAssignment(base({ dueAt: due, submissionTypes: ["not_graded"] }), TZ, NOW)).toBe("completed");
    expect(classifyAssignment(base({ dueAt: due, submissionTypes: [] }), TZ, NOW)).toBe("completed");
  });

  it("nothing to submit, graded on paper -> completed, not overdue", () => {
    const a = base({ dueAt: new Date("2025-06-10T14:00:00.000Z"), submissionTypes: ["none"], submissionStatus: "graded" });
    expect(classifyAssignment(a, TZ, NOW)).toBe("completed");
  });

  it("nothing to submit, past due long before the cutoff -> done", () => {
    const a = base({
      dueAt: new Date("2025-01-01T14:00:00.000Z"),
      missingFlag: false,
      submissionTypes: ["none"],
    });
    expect(classifyAssignment(a, TZ, NOW)).toBe("completed");
  });

  it("past due, not graded, before the cutoff -> done", () => {
    const a = base({
      dueAt: new Date("2025-01-01T14:00:00.000Z"),
      missingFlag: false,
      submissionTypes: ["not_graded"],
    });
    expect(classifyAssignment(a, TZ, NOW)).toBe("completed");
  });

  it("past due with empty submission_types, before the cutoff -> done", () => {
    const a = base({
      dueAt: new Date("2025-01-01T14:00:00.000Z"),
      missingFlag: false,
      submissionTypes: [],
    });
    expect(classifyAssignment(a, TZ, NOW)).toBe("completed");
  });

  it("manual completedOverride=true wins over everything, even missing+excused", () => {
    const a = base({
      dueAt: new Date("2025-01-01T14:00:00.000Z"),
      missingFlag: true,
      excused: true,
      completedOverride: true,
    });
    expect(classifyAssignment(a, TZ, NOW)).toBe("completed");
  });

  it("completedOverride=false reopens a Canvas-submitted item back to date-based logic", () => {
    const a = base({
      dueAt: new Date("2025-06-01T14:00:00.000Z"),
      submissionStatus: "submitted",
      missingFlag: false,
      submissionTypes: ["online_upload"],
      completedOverride: false,
    });
    expect(classifyAssignment(a, TZ, NOW)).toBe("overdue");
  });

  it("timezone matters: same instant is due_today in one zone, overdue-eligible in another", () => {
    // 2025-06-11T02:30:00Z is 2025-06-10 22:30 in New York (still "today"
    // relative to a US Pacific student whose day hasn't rolled over) but
    // 2025-06-11 11:30 in Tokyo (also today there). Use a due date that is
    // clearly yesterday in NY but still "later today" in a west-of-UTC zone
    // relative to a shifted `now`.
    const dueAt = new Date("2025-06-11T04:00:00.000Z"); // 00:00 EDT June 11
    const nowUtc = new Date("2025-06-11T14:00:00.000Z"); // 10:00 EDT June 11 -> already past midnight, same day
    expect(classifyAssignment(base({ dueAt }), "America/New_York", nowUtc)).toBe("overdue");
    expect(classifyAssignment(base({ dueAt: new Date("2025-06-11T20:00:00.000Z") }), "America/New_York", nowUtc)).toBe("due_today");

    // Same due instant, but from Honolulu's perspective (UTC-10) it's still
    // June 10, 18:00 — i.e. due date already fully in the past relative to
    // a Honolulu "now" of June 11 04:00 local.
    const honoluluNow = new Date("2025-06-11T14:00:00.000Z"); // 04:00 HST June 11
    expect(classifyAssignment(base({ dueAt }), "Pacific/Honolulu", honoluluNow)).toBe("overdue");
  });

  it("due at midnight local time is late once midnight passes", () => {
    // 2025-06-11T04:00:00Z = 2025-06-11T00:00:00 in America/New_York
    const a = base({ dueAt: new Date("2025-06-11T04:00:00.000Z") });
    expect(classifyAssignment(a, TZ, NOW)).toBe("overdue");
  });

  it("pending_review submission counts as completed", () => {
    const a = base({
      dueAt: new Date("2025-06-01T14:00:00.000Z"),
      submissionStatus: "pending_review",
    });
    expect(classifyAssignment(a, TZ, NOW)).toBe("completed");
  });
});
