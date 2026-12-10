import { beforeEach, describe, expect, it, vi } from "vitest";
import { BURST_GAP_MS, DAILY_MAX, DEFAULT_PREFS, EMPTY_STATE, enqueue, inQuiet, plan, plainSnippet, prefsFrom, subjectFor, undoFailed, type CanvasEmailItem, type CanvasEmailPrefs } from "@/lib/canvas-email/rules";

const queued: CanvasEmailItem[][] = [];
vi.mock("@/lib/canvas-email/server", () => ({ queueCanvasEmails: async (_u: string, items: CanvasEmailItem[]) => void queued.push(items) }));
vi.mock("@/lib/push", () => ({ hasPush: async () => false, sendPush: async () => {} }));
vi.mock("@/lib/notify-prefs", () => ({ loadNotifyPrefs: async () => ({ prefs: { grades: true, newWork: true, dueChanges: true }, timezone: "UTC" }) }));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    user: { findUnique: async () => ({ timezone: "UTC" }) },
    assignment: { findMany: async () => [{ id: "A1", canvasId: "1" }, { id: "A2", canvasId: "2" }, { id: "A3", canvasId: "3" }] },
    course: { findMany: async () => [{ id: "c", name: "Biology", courseCode: "BIO" }] },
    adminNotification: { findMany: async () => [], createMany: async () => ({}) },
  },
}));

const TZ = "America/Los_Angeles";
// 2026-12-14 at 10:00 in Los Angeles
const at = (h: number, m = 0) => new Date(Date.UTC(2026, 11, 14, h + 8, m));
const item = (key: string, kind: CanvasEmailItem["kind"] = "graded"): CanvasEmailItem => ({ key, kind, title: `t ${key}`, body: `b ${key}`, course: "BIO", path: `/today?assignment=${key}`, at: at(9).toISOString() });

describe("change detection feeds emails", () => {
  beforeEach(() => void (queued.length = 0));
  it("turns grades, new work, due changes and missing into email items with stable keys", async () => {
    const { notifyAssignmentChanges } = await import("@/lib/canvas/change-notify");
    const due = new Date(Date.now() + 3 * 86_400_000);
    const base = { courseId: "c", grade: null, excused: false, missingFlag: false, pointsPossible: 10 };
    await notifyAssignmentChanges(
      "u",
      [
        { id: "A1", canvasId: "1", score: null, grade: null, dueAt: due, excused: false, missingFlag: false },
        { id: "A2", canvasId: "2", score: null, grade: null, dueAt: due, excused: false, missingFlag: false },
      ],
      [
        { ...base, canvasId: "1", name: "Lab", score: 9, dueAt: due },
        { ...base, canvasId: "2", name: "Essay", score: null, dueAt: new Date(due.getTime() + 86_400_000), missingFlag: true },
        { ...base, canvasId: "3", name: "Quiz", score: null, dueAt: due },
      ]
    );
    const items = queued.flat();
    expect(items.map((i) => i.kind).sort()).toEqual(["due", "graded", "missing", "newWork"]);
    const graded = items.find((i) => i.kind === "graded")!;
    expect(graded.body).toContain("9 / 10 (90%)");
    expect(graded.path).toBe("/today?assignment=A1");
    expect(new Set(items.map((i) => i.key)).size).toBe(items.length);
  });
  it("sends nothing on the very first sync", async () => {
    const { notifyAssignmentChanges } = await import("@/lib/canvas/change-notify");
    await notifyAssignmentChanges("u", [], [{ canvasId: "1", courseId: "c", name: "Lab", score: 9, grade: null, dueAt: null, excused: false, missingFlag: false, pointsPossible: 10 }]);
    expect(queued.flat()).toHaveLength(0);
  });
});

describe("canvas email rules", () => {
  it("defaults: grades, announcements and due dates instant; the rest in the digest", () => {
    expect(DEFAULT_PREFS.kinds).toMatchObject({ graded: "instant", announcement: "instant", due: "instant", newWork: "digest", updated: "digest", comment: "digest", missing: "digest" });
    expect(prefsFrom({ kinds: { graded: "nope" }, digestHour: 99 }).kinds.graded).toBe("instant");
    expect(prefsFrom({ digestHour: 99 }).digestHour).toBe(17);
  });
  it("dedupes: a change is only ever queued once, even after it was sent", () => {
    let s = enqueue(EMPTY_STATE, [item("a"), item("a"), item("b")], DEFAULT_PREFS);
    expect(s.queue.map((i) => i.key)).toEqual(["a", "b"]);
    s = plan(s, DEFAULT_PREFS, at(10), TZ).state;
    expect(s.queue).toHaveLength(0);
    s = enqueue(s, [item("a")], DEFAULT_PREFS);
    expect(s.queue).toHaveLength(0);
  });
  it("batches a burst into one email and holds the next inside the gap", () => {
    let s = enqueue(EMPTY_STATE, [item("a"), item("b"), item("c")], DEFAULT_PREFS);
    const r = plan(s, DEFAULT_PREFS, at(10), TZ);
    expect(r.send).toHaveLength(1);
    expect(r.send[0].items).toHaveLength(3);
    expect(subjectFor(r.send[0])).toBe("3 new grades");
    s = enqueue(r.state, [item("d")], DEFAULT_PREFS);
    expect(plan(s, DEFAULT_PREFS, at(10, 5), TZ).send).toHaveLength(0);
    const later = plan(s, DEFAULT_PREFS, new Date(at(10).getTime() + BURST_GAP_MS), TZ);
    expect(later.send[0].items.map((i) => i.key)).toEqual(["d"]);
  });
  it("holds everything in quiet hours and sends it after", () => {
    const s = enqueue(EMPTY_STATE, [item("a")], DEFAULT_PREFS);
    expect(inQuiet(22, DEFAULT_PREFS.quiet)).toBe(true);
    expect(inQuiet(6, DEFAULT_PREFS.quiet)).toBe(true);
    expect(inQuiet(12, DEFAULT_PREFS.quiet)).toBe(false);
    expect(plan(s, DEFAULT_PREFS, at(22), TZ).send).toHaveLength(0);
    expect(plan(s, DEFAULT_PREFS, at(7, 30), TZ).send).toHaveLength(1);
  });
  it("sends the digest once, at the digest hour, with the digest kinds", () => {
    let s = enqueue(EMPTY_STATE, [item("n1", "newWork"), item("c1", "comment")], DEFAULT_PREFS);
    expect(plan(s, DEFAULT_PREFS, at(12), TZ).send).toHaveLength(0);
    const r = plan(s, DEFAULT_PREFS, at(17), TZ);
    expect(r.send).toEqual([{ type: "digest", items: expect.any(Array) }]);
    expect(r.send[0].items).toHaveLength(2);
    s = enqueue(r.state, [item("n2", "newWork")], DEFAULT_PREFS);
    expect(plan(s, DEFAULT_PREFS, at(19), TZ).send).toHaveLength(0);
  });
  it("never sends more than the daily max; the rest waits for tomorrow's digest", () => {
    let s = EMPTY_STATE;
    let sent = 0;
    for (let k = 0; k < 10; k++) {
      s = enqueue(s, [item(`g${k}`)], DEFAULT_PREFS);
      const r = plan(s, DEFAULT_PREFS, new Date(at(8).getTime() + k * BURST_GAP_MS), TZ);
      sent += r.send.length;
      s = r.state;
    }
    const evening = plan(s, DEFAULT_PREFS, at(17), TZ);
    sent += evening.send.length;
    expect(sent).toBe(DAILY_MAX);
    expect(evening.send[0]?.type).toBe("digest");
    const more = enqueue(evening.state, [item("late")], DEFAULT_PREFS);
    expect(plan(more, DEFAULT_PREFS, at(18), TZ).send).toHaveLength(0);
  });
  it("unsubscribed or a kind turned off: nothing goes out", () => {
    const off: CanvasEmailPrefs = { ...DEFAULT_PREFS, off: true };
    expect(enqueue(EMPTY_STATE, [item("a")], off).queue).toHaveLength(0);
    const s = enqueue(EMPTY_STATE, [item("a")], DEFAULT_PREFS);
    expect(plan(s, off, at(10), TZ)).toMatchObject({ send: [], state: { queue: [] } });
    const noGrades: CanvasEmailPrefs = { ...DEFAULT_PREFS, kinds: { ...DEFAULT_PREFS.kinds, graded: "off" } };
    expect(plan(s, noGrades, at(10), TZ).send).toHaveLength(0);
  });
  it("makes plain announcement snippets", () => {
    expect(plainSnippet("<p>Hi&nbsp;class &amp; all</p><p>Test   Friday</p>", 100)).toBe("Hi class & all Test Friday");
    expect(plainSnippet("x".repeat(50), 10)).toHaveLength(10);
  });
});

describe("canvas email flag and unsubscribe", () => {
  it("is on only for the owner unless turned on for everyone", async () => {
    const { flagAllows } = await vi.importActual<typeof import("@/lib/canvas-email/server")>("@/lib/canvas-email/server");
    const { ADMIN_EMAIL } = await import("@/lib/admin");
    expect(flagAllows({ everyone: false, emails: [] }, ["student@school.org"])).toBe(false);
    expect(flagAllows({ everyone: false, emails: [] }, [ADMIN_EMAIL.toUpperCase()])).toBe(true);
    expect(flagAllows({ everyone: false, emails: ["friend@school.org"] }, ["friend@school.org"])).toBe(true);
    expect(flagAllows({ everyone: true, emails: [] }, ["anyone@x.org"])).toBe(true);
  });
  it("puts a Canvas-only one-click unsubscribe in every email", async () => {
    const { canvasUnsubscribeUrl } = await vi.importActual<typeof import("@/lib/canvas-email/server")>("@/lib/canvas-email/server");
    const { canvasEmailHtml } = await import("@/lib/canvas-email/template");
    const url = canvasUnsubscribeUrl("u1");
    expect(url).toMatch(/\/api\/email\/unsubscribe\?u=u1&t=[\w-]+&s=canvas$/);
    const html = canvasEmailHtml({ type: "digest", items: [item("a", "newWork"), item("b", "graded")] }, { appUrl: "https://docketplanner.me", unsubscribe: url, tz: TZ });
    expect(html).toContain(url.replace(/&/g, "&amp;").split("&amp;")[0]);
    expect(html).toContain("Unsubscribe");
    expect(html).toContain("https://docketplanner.me/today?assignment=a");
  });
});

describe("assignment edits", () => {
  beforeEach(() => void (queued.length = 0));
  it("emails a renamed or re-pointed assignment once, as an update", async () => {
    const { notifyAssignmentChanges } = await import("@/lib/canvas/change-notify");
    const stored = [{ id: "A1", canvasId: "1", score: null, grade: null, dueAt: null, excused: false, missingFlag: false, name: "Lab", pointsPossible: 10 }];
    const row = { canvasId: "1", courseId: "c", name: "Lab 2", score: null, grade: null, dueAt: null, excused: false, missingFlag: false, pointsPossible: 20 };
    await notifyAssignmentChanges("u", stored, [row]);
    await notifyAssignmentChanges("u", stored, [row]);
    const items = queued.flat();
    expect(items[0]).toMatchObject({ kind: "updated", body: "Lab 2 · now 20 points" });
    expect(items[0].key).toBe(items[1].key);
  });
});

describe("a failed send gives back its slot", () => {
  it("keeps the items and doesn't use up the cap, the gap or today's digest", () => {
    const prefs: CanvasEmailPrefs = { ...DEFAULT_PREFS, kinds: { ...DEFAULT_PREFS.kinds, newWork: "digest" } };
    const before = enqueue(EMPTY_STATE, [item("a"), item("n", "newWork")], prefs);
    const r = plan(before, prefs, at(18), TZ);
    expect(r.send.map((o) => o.type)).toEqual(["instant", "digest"]);
    const after = undoFailed(before, r.state, r.send);
    expect(after.queue.map((i) => i.key).sort()).toEqual(["a", "n"]);
    expect(after.sentCount).toBe(0);
    expect(after.lastInstantAt).toBeNull();
    expect(after.lastDigestDay).toBeNull();
    // The next try sends both again, still as one instant and one digest.
    expect(plan(after, prefs, at(18, 1), TZ).send.map((o) => o.type)).toEqual(["instant", "digest"]);
  });
  it("only gives back the sends that failed", () => {
    const prefs = DEFAULT_PREFS;
    const before = enqueue(EMPTY_STATE, [item("a"), item("n", "newWork")], prefs);
    const r = plan(before, prefs, at(18), TZ);
    const after = undoFailed(before, r.state, r.send.filter((o) => o.type === "digest"));
    expect(after.queue.map((i) => i.key)).toEqual(["n"]);
    expect(after.sentCount).toBe(1);
    expect(after.lastInstantAt).not.toBeNull();
    expect(after.lastDigestDay).toBeNull();
    expect(undoFailed(before, r.state, [])).toBe(r.state);
  });
});
