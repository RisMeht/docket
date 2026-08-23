import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { canvasAssignmentToRow } from "@/lib/canvas/sync";
import type { CanvasAssignment } from "@/lib/canvas/client";

const TEST_EMAIL = "sync-test-fixture@example.com";
let userId: string;
let courseId: string;

beforeAll(async () => {
  const user = await prisma.user.create({
    data: { email: TEST_EMAIL, passwordHash: "x", name: "Sync Fixture" },
  });
  userId = user.id;
  const course = await prisma.course.create({
    data: { userId, canvasId: "999001", name: "Test Course" },
  });
  courseId = course.id;
});

afterAll(async () => {
  await prisma.user.delete({ where: { id: userId } }); // cascades course + assignment
});

function fakeCanvasAssignment(overrides: Partial<CanvasAssignment> = {}): CanvasAssignment {
  return {
    id: 42,
    name: "Original Name",
    description: "desc",
    due_at: "2025-06-01T14:00:00Z",
    lock_at: null,
    unlock_at: null,
    points_possible: 10,
    html_url: "https://canvas.example.com/a/42",
    submission_types: ["online_upload"],
    workflow_state: "published",
    updated_at: "2025-05-01T00:00:00Z",
    submission: {
      workflow_state: "unsubmitted",
      submitted_at: null,
      missing: false,
      late: false,
      excused: false,
      score: null,
      grade: null,
    },
    ...overrides,
  };
}

describe("canvas sync upsert never clobbers Docket-owned fields", () => {
  it("preserves starred, priority, and personal notes across a re-sync", async () => {
    const canvasId = "42";

    // First "sync": create the row.
    await prisma.assignment.upsert({
      where: { userId_canvasId: { userId, canvasId } },
      create: { userId, courseId, canvasId, ...canvasAssignmentToRow(fakeCanvasAssignment()) },
      update: { courseId, ...canvasAssignmentToRow(fakeCanvasAssignment()), deletedAt: null },
    });

    // The user organizes it in Docket.
    await prisma.assignment.update({
      where: { userId_canvasId: { userId, canvasId } },
      data: { starred: true, priority: "high", personalNotes: "ask professor about rubric" },
    });

    // Second "sync": Canvas changed the due date and name.
    const updatedFromCanvas = fakeCanvasAssignment({
      name: "Renamed by professor",
      due_at: "2025-06-08T14:00:00Z",
    });
    await prisma.assignment.upsert({
      where: { userId_canvasId: { userId, canvasId } },
      create: { userId, courseId, canvasId, ...canvasAssignmentToRow(updatedFromCanvas) },
      update: { courseId, ...canvasAssignmentToRow(updatedFromCanvas), deletedAt: null },
    });

    const row = await prisma.assignment.findUniqueOrThrow({
      where: { userId_canvasId: { userId, canvasId } },
    });

    // Canvas-owned fields updated:
    expect(row.name).toBe("Renamed by professor");
    expect(row.dueAt?.toISOString()).toBe(new Date("2025-06-08T14:00:00Z").toISOString());

    // Docket-owned fields untouched:
    expect(row.starred).toBe(true);
    expect(row.priority).toBe("high");
    expect(row.personalNotes).toBe("ask professor about rubric");
  });

  it("soft-deletes assignments Canvas no longer returns, without losing the row", async () => {
    const canvasId = "777";
    await prisma.assignment.create({
      data: { userId, courseId, canvasId, ...canvasAssignmentToRow(fakeCanvasAssignment({ id: 777 })) },
    });
    await prisma.assignment.update({
      where: { userId_canvasId: { userId, canvasId } },
      data: { personalNotes: "important context" },
    });

    // Simulate the sync's soft-delete pass: this id is absent from the
    // "seen" set on the latest sync.
    await prisma.assignment.updateMany({
      where: { userId, canvasId: { notIn: ["42"] }, deletedAt: null },
      data: { deletedAt: new Date() },
    });

    const row = await prisma.assignment.findUniqueOrThrow({
      where: { userId_canvasId: { userId, canvasId } },
    });
    expect(row.deletedAt).not.toBeNull();
    expect(row.personalNotes).toBe("important context");
  });
});
