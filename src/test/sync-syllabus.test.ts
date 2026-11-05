import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { upsertCoursesAndAssignments } from "@/lib/canvas/sync";
import type { CanvasCourse } from "@/lib/canvas/client";

// Syllabi are compared by the database, not read back: a changed one is
// saved, an unchanged one is left alone, and a removed one is cleared.
const EMAIL = "sync-syllabus-fixture@example.com";
let userId: string;
const course = (syllabus: string | null): CanvasCourse => ({ id: 777001, name: "Biology", course_code: "BIO", syllabus_body: syllabus, enrollments: [{ type: "student" }] } as unknown as CanvasCourse);
const stored = () => prisma.course.findFirst({ where: { userId, canvasId: "777001" }, select: { syllabusBody: true, updatedAt: true } });

beforeAll(async () => {
  await prisma.user.deleteMany({ where: { email: EMAIL } });
  userId = (await prisma.user.create({ data: { email: EMAIL, passwordHash: "x", name: "Syllabus Fixture" } })).id;
});
afterAll(async () => {
  await prisma.user.delete({ where: { id: userId } });
});

describe("syllabus sync", () => {
  it("saves a new class's syllabus, updates a changed one, keeps an unchanged one and clears a removed one", async () => {
    await upsertCoursesAndAssignments(userId, [course("<p>Week 1: cells</p>")], async () => []);
    expect((await stored())?.syllabusBody).toBe("<p>Week 1: cells</p>");

    const before = (await stored())!.updatedAt.getTime();
    await new Promise((r) => setTimeout(r, 20));
    await upsertCoursesAndAssignments(userId, [course("<p>Week 1: cells</p>")], async () => []);
    expect((await stored())!.updatedAt.getTime()).toBe(before);

    await upsertCoursesAndAssignments(userId, [course("<p>Week 1: cells and DNA</p>")], async () => []);
    expect((await stored())?.syllabusBody).toBe("<p>Week 1: cells and DNA</p>");

    await upsertCoursesAndAssignments(userId, [course(null)], async () => []);
    expect((await stored())?.syllabusBody).toBeNull();
  });
});
