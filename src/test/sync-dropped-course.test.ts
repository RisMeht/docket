import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { upsertCoursesAndAssignments } from "@/lib/canvas/sync";
import type { CanvasCourse } from "@/lib/canvas/client";

// A dropped class disappears from both of Canvas's course lists. It must
// stop counting as current (so its old work leaves Today), come back if the
// student re-enrolls, and never be retired by an empty list.
const EMAIL = "sync-dropped-fixture@example.com";
let userId: string;
const course = (id: number, name: string): CanvasCourse => ({ id, name, course_code: name.slice(0, 3).toUpperCase(), enrollments: [{ type: "student", enrollment_state: "active" }] } as unknown as CanvasCourse);
const active = async () => (await prisma.course.findMany({ where: { userId, isActive: true }, select: { canvasId: true }, orderBy: { canvasId: "asc" } })).map((c) => c.canvasId);

beforeAll(async () => {
  await prisma.user.deleteMany({ where: { email: EMAIL } });
  userId = (await prisma.user.create({ data: { email: EMAIL, passwordHash: "x", name: "Dropped Fixture" } })).id;
});
afterAll(async () => {
  await prisma.user.delete({ where: { id: userId } });
});

describe("dropped classes", () => {
  it("retires a class Canvas no longer lists, ignores an empty list, and brings it back on re-enroll", async () => {
    await upsertCoursesAndAssignments(userId, [course(880001, "Biology"), course(880002, "Spanish")], async () => []);
    expect(await active()).toEqual(["880001", "880002"]);

    await upsertCoursesAndAssignments(userId, [course(880001, "Biology")], async () => []);
    expect(await active()).toEqual(["880001"]);

    await upsertCoursesAndAssignments(userId, [], async () => []);
    expect(await active()).toEqual(["880001"]);

    await upsertCoursesAndAssignments(userId, [course(880001, "Biology"), course(880002, "Spanish")], async () => []);
    expect(await active()).toEqual(["880001", "880002"]);
  });
});
