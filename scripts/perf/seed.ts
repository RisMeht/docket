import "dotenv/config";
import { mkdirSync, writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { prisma } from "../../src/lib/prisma";
import { createSessionToken } from "../../src/lib/auth";
import { withAcceptance } from "../../src/lib/legal";

/*
 * A made-up demo student for local perf runs, sized like a real semester
 * (production accounts are much bigger than the usual seed): 7 classes,
 * ~280 assignments (most already done), 30 tasks, starred and missing work.
 * Every id starts with "seedtest-"; nothing here is real student data.
 *
 *   npx tsx scripts/perf/seed.ts          create (prints nothing secret; the
 *                                          session goes to perf-artifacts/)
 *   npx tsx scripts/perf/seed.ts delete   remove the demo student
 */
const EMAIL = "seedtest-perf@example.com";

async function wipe() {
  const old = await prisma.user.findUnique({ where: { email: EMAIL } });
  if (!old) return;
  await prisma.assignment.deleteMany({ where: { userId: old.id } });
  await prisma.task.deleteMany({ where: { userId: old.id } });
  await prisma.course.deleteMany({ where: { userId: old.id } });
  await prisma.canvasConnection.deleteMany({ where: { userId: old.id } });
  await prisma.siteFlag.deleteMany({ where: { key: { contains: old.id } } });
  await prisma.user.delete({ where: { id: old.id } }).catch((e) => console.error("user delete", e.message));
}

const COURSES = [
  { name: "AP Biology", color: "#34C759", grade: "A-", score: 91.4 },
  { name: "English 11", color: "#FF9500", grade: "B+", score: 88.2 },
  { name: "Precalculus", color: "#5856D6", grade: "A", score: 94.6 },
  { name: "US History", color: "#FF3B30", grade: "B", score: 84.9 },
  { name: "Spanish III", color: "#FF2D55", grade: "A", score: 95.1 },
  { name: "Chemistry", color: "#007AFF", grade: "B+", score: 87.7 },
  { name: "Studio Art", color: "#AF52DE", grade: "A", score: 97.0 },
];
const KINDS = ["Problem set", "Reading quiz", "Lab report", "Discussion", "Worksheet", "Essay draft", "Vocab quiz", "Notes check", "Unit test", "Project check-in"];
const LOREM = "Read the assigned pages and answer every question in full sentences. Show your work for each step, cite the text where it helps, and upload a single PDF or clear photos. Late work loses ten percent a day unless you talk to me first. ";

async function main() {
  await wipe();
  if (process.argv[2] === "delete") {
    console.log("deleted", EMAIL);
    return;
  }
  const hash = await bcrypt.hash(randomBytes(16).toString("hex"), 10);
  const created = new Date(Date.now() - 40 * 86400_000);
  const settings = withAcceptance(JSON.stringify({ setup: "done" }), "signup");
  const user = await prisma.user.create({
    data: { email: EMAIL, name: "Maya Chen", passwordHash: hash, timezone: "America/Los_Angeles", emailVerified: true, workspaceEmoji: settings, createdAt: created },
  });
  await prisma.canvasConnection.create({ data: { userId: user.id, baseUrl: "https://seedtest.instructure.com", connectionSource: "token", canvasName: "Maya Chen", lastSyncStatus: "success",
    // In the future so the app never starts a Canvas sync against the made-up
    // school during a run (that would fail and open "Fix your Canvas connection").
    lastSyncedAt: new Date(Date.now() + 3 * 86400_000) } });
  const courseIds: string[] = [];
  for (const [i, c] of COURSES.entries()) {
    const row = await prisma.course.create({ data: { userId: user.id, canvasId: `seedtest-c${i}`, name: c.name, courseCode: c.name, term: "Fall 2026", color: c.color, currentGrade: c.grade, currentScore: c.score } });
    courseIds.push(row.id);
  }
  // A semester: every class has ~40 assignments spread from 90 days ago to
  // 30 days ahead. Past ones are graded, a few are missing; future ones open.
  const now = Date.now();
  let n = 0;
  const rows = [];
  for (const [ci, courseId] of courseIds.entries()) {
    for (let k = 0; k < 40; k++) {
      const day = -90 + Math.round((k / 40) * 120) + (ci % 3);
      const due = new Date(now + day * 86400_000);
      due.setHours([8, 15, 23][k % 3], 59, 0, 0);
      const past = due.getTime() < now;
      const missing = past && k % 13 === 5;
      const submitted = past && !missing;
      const pts = [10, 20, 25, 50, 100][k % 5];
      rows.push({
        userId: user.id,
        courseId,
        canvasId: `seedtest-a${n++}`,
        name: `${KINDS[k % KINDS.length]} ${Math.floor(k / KINDS.length) + 1}.${(k % 7) + 1}: ${COURSES[ci].name}`,
        dueAt: due,
        pointsPossible: pts,
        submissionTypes: JSON.stringify([k % 4 === 0 ? "on_paper" : "online_upload"]),
        description: `<p>${LOREM.repeat(1 + (k % 4))}</p>`,
        workflowState: "published",
        submissionStatus: submitted ? "graded" : "unsubmitted",
        submittedAt: submitted ? new Date(due.getTime() - 3600_000) : null,
        score: submitted ? Math.round(pts * (0.75 + ((k * 7) % 25) / 100)) : null,
        grade: null,
        missingFlag: missing,
        starred: !past && k % 9 === 0,
        priority: !past && k % 6 === 0 ? "high" : null,
        htmlUrl: `https://seedtest.instructure.com/courses/${ci}/assignments/${k}`,
      });
    }
  }
  await prisma.assignment.createMany({ data: rows });
  const tasks = [];
  for (let k = 0; k < 30; k++) {
    const due = k % 5 === 4 ? null : new Date(now + (k - 8) * 86400_000);
    const done = k < 10;
    tasks.push({ userId: user.id, title: `Seedtest task ${k + 1}: ${["study group", "print notes", "email teacher", "flashcards", "review quiz"][k % 5]}`, dueAt: due, completed: done, completedAt: done ? new Date(now - (10 - k) * 86400_000) : null, starred: k % 7 === 3, estimateMinutes: [15, 30, 45, 60][k % 4] });
  }
  for (const t of tasks) await prisma.task.create({ data: t });
  const { grantGems } = await import("../../src/lib/rewards/server");
  await grantGems(user.id, 1240).catch((e: Error) => console.error("gems", e.message));
  const token = await createSessionToken(user.id, "password");
  mkdirSync("perf-artifacts", { recursive: true });
  writeFileSync("perf-artifacts/session.json", JSON.stringify({ userId: user.id, email: EMAIL, cookie: { name: "docket_session", value: token } }));
  console.log(`seeded ${EMAIL}: ${courseIds.length} classes, ${rows.length} assignments, ${tasks.length} tasks (session in perf-artifacts/session.json)`);
}

main().finally(() => prisma.$disconnect());
