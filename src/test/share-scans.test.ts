import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { turnInChoices } from "@/lib/share-inbox";
import { filesPickerAccept } from "@/components/assignment/submit-panel";
import { fromBase64, toBase64 } from "@/lib/scan/backup";

const now = Date.parse("2026-12-15T12:00:00Z");
const a = (name: string, dueAt: string | null, extra: Partial<{ submissionTypes: string[]; excused: boolean; hidden: boolean; status: string; lockAt: string | null }> = {}) => ({
  name, course: { name: "Chemistry" }, dueAt, submissionTypes: ["online_upload"], excused: false, hidden: false, status: "upcoming", lockAt: null, ...extra,
});

describe("Share to Docket: turn in choices", () => {
  it("puts the soonest due first, then past due (newest first), then undated", () => {
    const list = [a("Later", "2026-12-20T12:00:00Z"), a("Undated", null), a("Soon", "2026-12-16T12:00:00Z"), a("Old late", "2026-12-01T12:00:00Z"), a("New late", "2026-12-14T12:00:00Z")];
    expect(turnInChoices(list, "", now).map((x) => x.name)).toEqual(["Soon", "Later", "New late", "Old late", "Undated"]);
  });
  it("leaves out what can't take a file, is done, excused, hidden or locked; searches name and class", () => {
    const list = [a("Quiz", "2026-12-16T12:00:00Z", { submissionTypes: ["online_quiz"] }), a("Done", "2026-12-16T12:00:00Z", { status: "completed" }), a("Excused", null, { excused: true }),
      a("Hidden", null, { hidden: true }), a("Locked", "2026-12-10T12:00:00Z", { lockAt: "2026-12-11T00:00:00Z" }), a("Lab report", "2026-12-17T12:00:00Z")];
    expect(turnInChoices(list, "", now).map((x) => x.name)).toEqual(["Lab report"]);
    expect(turnInChoices(list, "chem", now)).toHaveLength(1);
    expect(turnInChoices(list, "essay", now)).toHaveLength(0);
  });
});

describe("Files button on phones", () => {
  it("asks for documents only so iPhone opens Files directly", () => {
    expect(filesPickerAccept(null)).toContain(".pdf");
    expect(filesPickerAccept(null)).not.toContain("image");
    expect(filesPickerAccept(["pdf", "jpg"])).toBe(".pdf");
    expect(filesPickerAccept(["jpg", "png"])).toBeNull();
  });
});

describe("Scan backup", () => {
  it("base64 round-trips big binary pieces", () => {
    const bytes = new Uint8Array(300_000).map((_, i) => (i * 7) & 255);
    expect(fromBase64(toBase64(bytes))).toEqual(bytes);
  });
  it("creates its tables additively and only for the student's own rows", () => {
    const src = readFileSync("src/lib/scan-backup-server.ts", "utf8");
    expect(src).toMatch(/CREATE TABLE IF NOT EXISTS "ScanBackup"/);
    expect(src).not.toMatch(/DROP TABLE|ALTER TABLE/);
    // Every read is scoped to the student, except the one lookup that checks who owns an id.
    const unscoped = (src.match(/FROM "ScanBackup" WHERE[^`]*/g) ?? []).filter((q) => !q.includes("userId"));
    expect(unscoped).toHaveLength(1);
    expect(src).toMatch(/SELECT "userId" FROM "ScanBackup" WHERE "id"/);
  });
  it("service worker keeps shared files and the manifest posts them", () => {
    expect(readFileSync("public/sw.js", "utf8")).toMatch(/pathname === "\/share-target"/);
    const m = readFileSync("src/app/manifest.ts", "utf8");
    expect(m).toMatch(/method: "POST"/);
    expect(m).toMatch(/enctype: "multipart\/form-data"/);
  });
});
