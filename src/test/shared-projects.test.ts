import { describe, expect, it, vi, beforeEach } from "vitest";

/* A tiny fake database for the shared-projects service: just the calls it
   makes, with rows set per test. */
const db = vi.hoisted(() => ({
  members: [] as { id: string; projectId: string; userId: string; role: string; status: string; lastNudgedAt: Date | null; invitedBy: string | null; doneForMe: boolean }[],
  users: [] as { id: string; name: string; email: string; notificationEmail: string | null; isActive: boolean }[],
  canvas: [] as { userId: string; baseUrl: string }[],
  flags: [] as { key: string; value: string }[],
  hidden: [] as string[],
  updated: [] as unknown[],
}));

vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("@/lib/push", () => ({ hasPush: async () => false, sendPush: async () => {} }));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    sharedMember: {
      findUnique: async ({ where }: { where: { projectId_userId: { projectId: string; userId: string } } }) =>
        db.members.find((m) => m.projectId === where.projectId_userId.projectId && m.userId === where.projectId_userId.userId) ?? null,
      update: async (q: unknown) => { db.updated.push(q); return {}; },
      count: async () => 1,
      create: async (q: unknown) => { db.updated.push(q); return {}; },
    },
    sharedProject: { findUnique: async () => ({ title: "Lab report", kind: "project" }) },
    sharedSetting: {
      findMany: async () => db.hidden.map((userId) => ({ userId })),
      findUnique: async ({ where }: { where: { userId: string } }) => (db.hidden.includes(where.userId) ? { userId: where.userId, searchable: false } : null),
    },
    canvasConnection: {
      findUnique: async ({ where }: { where: { userId: string } }) => db.canvas.find((c) => c.userId === where.userId) ?? null,
      findMany: async ({ where }: { where: { baseUrl: { contains: string } } }) => db.canvas.filter((c) => c.baseUrl.includes(where.baseUrl.contains)),
    },
    user: {
      findMany: async ({ where }: { where: { id?: { in: string[] }; email?: { endsWith: string } } }) =>
        db.users.filter((u) => (where.id ? where.id.in.includes(u.id) : true) && (where.email ? u.email.endsWith(where.email.endsWith) : true)),
      findUnique: async ({ where }: { where: { id: string } }) => db.users.find((u) => u.id === where.id) ?? null,
    },
    siteFlag: {
      findMany: async ({ where }: { where: { key?: { startsWith: string; contains?: string }; OR?: unknown } }) => {
        if (where.OR) return db.flags.filter((f) => f.key.startsWith("dmblock:"));
        return db.flags.filter((f) => f.key.startsWith(where.key!.startsWith) && (!where.key!.contains || f.key.includes(where.key!.contains)));
      },
    },
    adminNotification: { create: async () => ({}) },
  },
}));

import { ShareError, getProject, invite, nudge, searchPeople } from "@/lib/shared/service";
import { can, canFind, mentions, nudgeAllowed, schoolKey } from "@/lib/shared/rules";

const me = { id: "me", email: "me@student.example.org", name: "Maya Lin" };
const user = (id: string, name: string, email: string) => ({ id, name, email, notificationEmail: null, isActive: true });

beforeEach(() => {
  db.members = [];
  db.flags = [];
  db.hidden = [];
  db.updated = [];
  db.users = [user("me", "Maya Lin", me.email), user("sam", "Sam Ortiz", "sam@gmail.com"), user("ali", "Ali Khan", "ali@gmail.com"), user("zoe", "Zoe Park", "zoe@gmail.com")];
  // Same Canvas host for me and Sam; Ali's host only *contains* mine; Zoe is elsewhere.
  db.canvas = [
    { userId: "me", baseUrl: "https://nueva.instructure.com" },
    { userId: "sam", baseUrl: "https://nueva.instructure.com/" },
    { userId: "ali", baseUrl: "https://notnueva.instructure.com" },
    { userId: "zoe", baseUrl: "https://other.instructure.com" },
  ];
});

describe("shared projects: rules", () => {
  it("finds same school or friends, never blocked, respects 'not searchable'", () => {
    expect(canFind({ sameSchool: true, friends: false, blocked: false, searchable: true })).toBe(true);
    expect(canFind({ sameSchool: false, friends: false, blocked: false, searchable: true })).toBe(false);
    expect(canFind({ sameSchool: true, friends: false, blocked: false, searchable: false })).toBe(false);
    expect(canFind({ sameSchool: false, friends: true, blocked: false, searchable: false })).toBe(true);
    expect(canFind({ sameSchool: true, friends: true, blocked: true, searchable: true })).toBe(false);
  });
  it("school key is the Canvas host, else a school email domain (not free mail)", () => {
    expect(schoolKey("https://Nueva.instructure.com/courses", "a@gmail.com")).toBe("nueva.instructure.com");
    expect(schoolKey(null, "a@nuevaschool.org")).toBe("nuevaschool.org");
    expect(schoolKey(null, "a@gmail.com")).toBeNull();
  });
  it("roles: invited people only view, members can't manage, owners can", () => {
    expect(can("member", "invited", "view")).toBe(true);
    expect(can("member", "invited", "edit")).toBe(false);
    expect(can("member", "active", "edit")).toBe(true);
    expect(can("member", "active", "manage")).toBe(false);
    expect(can("owner", "active", "manage")).toBe(true);
    expect(can(null, null, "view")).toBe(false);
  });
  it("nudge rate limit: one per person every 6 hours, never yourself", () => {
    const now = new Date("2026-12-09T12:00:00Z");
    expect(nudgeAllowed(null, now, false).ok).toBe(true);
    expect(nudgeAllowed(new Date("2026-12-09T11:00:00Z"), now, false)).toEqual({ ok: false, waitMin: 300 });
    expect(nudgeAllowed(new Date("2026-12-09T05:59:00Z"), now, false).ok).toBe(true);
    expect(nudgeAllowed(null, now, true).ok).toBe(false);
  });
  it("@mentions match first or full name", () => {
    const people = [{ userId: "s", name: "Sam Ortiz" }, { userId: "m", name: "Maya Lin" }];
    expect(mentions("hey @sam and @maya.lin, done?", people).sort()).toEqual(["m", "s"]);
    expect(mentions("email me@x.com", people)).toEqual([]);
  });
});

describe("shared projects: server checks", () => {
  it("can't see a project you're not in (reads as not found)", async () => {
    db.members = [{ id: "1", projectId: "p1", userId: "sam", role: "owner", status: "active", lastNudgedAt: null, invitedBy: null, doneForMe: false }];
    await expect(getProject("me", "p1")).rejects.toMatchObject({ status: 404 });
  });
  it("declined members can't see it either", async () => {
    db.members = [{ id: "1", projectId: "p1", userId: "me", role: "member", status: "declined", lastNudgedAt: null, invitedBy: "sam", doneForMe: false }];
    await expect(getProject("me", "p1")).rejects.toBeInstanceOf(ShareError);
  });
  it("search finds your school, not other schools (even look-alike hosts)", async () => {
    const people = await searchPeople(me, "a");
    expect(people).toEqual([]); // under 2 characters
    const found = await searchPeople(me, "sam");
    expect(found.map((p) => p.id)).toEqual(["sam"]);
    expect(await searchPeople(me, "ali")).toEqual([]);
    expect(await searchPeople(me, "zoe")).toEqual([]);
  });
  it("emails match only in full and are never returned", async () => {
    expect(await searchPeople(me, "sam@")).toEqual([]);
    const found = await searchPeople(me, "sam@gmail.com");
    expect(found).toEqual([{ id: "sam", name: expect.any(String), why: "school" }]);
    expect(JSON.stringify(found)).not.toContain("@");
  });
  it("'not searchable' hides you from your school", async () => {
    db.hidden = ["sam"];
    expect(await searchPeople(me, "sam")).toEqual([]);
  });
  it("block works both ways, in search and invites", async () => {
    db.members = [{ id: "1", projectId: "p1", userId: "me", role: "owner", status: "active", lastNudgedAt: null, invitedBy: null, doneForMe: false }];
    db.flags = [{ key: "dmblock:sam:me", value: "x" }];
    expect(await searchPeople(me, "sam")).toEqual([]);
    await expect(invite(me, "p1", "sam")).rejects.toMatchObject({ status: 403 });
    db.flags = [];
    await expect(invite(me, "p1", "sam")).resolves.toBeUndefined();
    await expect(invite(me, "p1", "zoe")).rejects.toMatchObject({ status: 403 });
  });
  it("a second nudge within 6 hours is refused", async () => {
    db.members = [
      { id: "1", projectId: "p1", userId: "me", role: "owner", status: "active", lastNudgedAt: null, invitedBy: null, doneForMe: false },
      { id: "2", projectId: "p1", userId: "sam", role: "member", status: "active", lastNudgedAt: new Date(Date.now() - 60 * 60 * 1000), invitedBy: "me", doneForMe: false },
    ];
    await expect(nudge(me, "p1", "sam")).rejects.toMatchObject({ status: 429 });
    db.members[1].lastNudgedAt = null;
    await expect(nudge(me, "p1", "sam")).resolves.toBeUndefined();
    await expect(nudge(me, "p1", "me")).rejects.toBeInstanceOf(ShareError);
  });
});
