import "dotenv/config";
import { prisma } from "../src/lib/prisma";
import bcrypt from "bcryptjs";
import { SignJWT } from "jose";
import { createHash, randomBytes } from "node:crypto";

// Temporary demo student for marketing videos. Delete with: npx tsx scripts/seedtest-video.ts delete
const EMAIL = "seedtest-video@example.com";

async function main() {
  const old = await prisma.user.findUnique({ where: { email: EMAIL } });
  if (old) {
    await prisma.assignment.deleteMany({ where: { userId: old.id } });
    await prisma.task.deleteMany({ where: { userId: old.id } });
    await prisma.course.deleteMany({ where: { userId: old.id } });
    await prisma.canvasConnection.deleteMany({ where: { userId: old.id } });
    await prisma.user.delete({ where: { id: old.id } }).catch((e) => console.error("user delete", e.message));
  }
  if (process.argv[2] === "delete") { console.log("deleted"); return; }
  const hash = await bcrypt.hash(randomBytes(16).toString("hex"), 10);
  const user = await prisma.user.create({ data: { email: EMAIL, name: "Maya Chen", passwordHash: hash, timezone: "America/Los_Angeles", emailVerified: true, workspaceEmoji: JSON.stringify({ setup: "done" }) } });
  await prisma.canvasConnection.create({ data: { userId: user.id, baseUrl: "https://seedtest.instructure.com", connectionSource: "token", canvasName: "Maya Chen", lastSyncedAt: new Date(), lastSyncStatus: "success" } });
  const courses = [
    { name: "AP Biology", color: "#34C759", grade: "A-", score: 91.4 },
    { name: "English 11", color: "#FF9500", grade: "B+", score: 88.2 },
    { name: "Precalculus", color: "#5856D6", grade: "A", score: 94.6 },
    { name: "US History", color: "#FF3B30", grade: "B", score: 84.9 },
    { name: "Spanish III", color: "#FF2D55", grade: "A", score: 95.1 },
    { name: "Chemistry", color: "#007AFF", grade: "B+", score: 87.7 },
  ];
  const ids: Record<string, string> = {};
  for (const [i, c] of courses.entries()) {
    const row = await prisma.course.create({ data: { userId: user.id, canvasId: `seedtest-c${i}`, name: c.name, courseCode: c.name, term: "Fall 2026", color: c.color, currentGrade: c.grade, currentScore: c.score } });
    ids[c.name] = row.id;
  }
  const now = new Date(); if (now.getHours() >= 20) { now.setDate(now.getDate() + 1); now.setHours(16, 0, 0, 0); }
  const at = (days: number, h: number, m = 59) => { const d = new Date(now); d.setDate(d.getDate() + days); d.setHours(h, m, 0, 0); return d; };
  const A: [string, string, number, number, Partial<{ missing: boolean; submitted: boolean; pts: number; score: number; paper: boolean }>?][] = [
    ["AP Biology", "Cell respiration lab report", -2, 23, { missing: true, pts: 50 }],
    ["US History", "Reading quiz: Chapter 12", -1, 8, { missing: true, pts: 10 }],
    ["Precalculus", "Problem set 7.3", 0, 23, { pts: 20, paper: true }],
    ["English 11", "Gatsby chapter 5 annotations", 0, 23, { pts: 15 }],
    ["Spanish III", "Vocab quiz: el viaje", 1, 8, { pts: 25, paper: true }],
    ["Chemistry", "Stoichiometry worksheet", 1, 23, { pts: 20, paper: true }],
    ["AP Biology", "Unit 4 notecards", 1, 23, { pts: 10, paper: true }],
    ["US History", "Primary source analysis", 2, 23, { pts: 40 }],
    ["Precalculus", "Unit 7 test", 3, 9, { pts: 100 }],
    ["English 11", "Essay draft: the American Dream", 3, 23, { pts: 50 }],
    ["Chemistry", "Lab: limiting reagents", 4, 23, { pts: 30 }],
    ["Spanish III", "Presentación oral", 4, 10, { pts: 40 }],
    ["AP Biology", "Unit 4 test", 5, 9, { pts: 100 }],
    ["US History", "DBQ outline", 6, 23, { pts: 30 }],
    ["Precalculus", "Problem set 7.2", -3, 23, { submitted: true, pts: 20, score: 19 }],
    ["English 11", "Discussion: Nick as narrator", -2, 23, { submitted: true, pts: 10, score: 10 }],
  ];
  for (const [i, [course, name, d, h, o = {}]] of A.entries()) {
    await prisma.assignment.create({ data: { userId: user.id, courseId: ids[course], canvasId: `seedtest-a${i}`, name, dueAt: at(d, h), pointsPossible: o.pts ?? 10, submissionTypes: JSON.stringify([o.paper ? "on_paper" : "online_upload"]), description: `<p>${name}. Instructions are posted in class and on the course page. Show your work and upload a PDF or photo.</p>`, workflowState: "published", submissionStatus: o.submitted ? "graded" : "unsubmitted", submittedAt: o.submitted ? at(d - 1, 20) : null, score: o.score ?? null, grade: o.score != null ? String(o.score) : null, missingFlag: !!o.missing, htmlUrl: `https://seedtest.instructure.com/courses/${i}/assignments/${i}` } });
  }
  await prisma.task.create({ data: { userId: user.id, title: "Study group for bio test", dueAt: at(4, 16, 0), estimateMinutes: 60 } });
  await prisma.task.create({ data: { userId: user.id, title: "Turn in field trip form", dueAt: at(1, 8, 0) } });
  const { grantGems } = await import("../src/lib/rewards/server"); await grantGems(user.id, 1240).catch((e) => console.error("gems", e.message));
  const pv = createHash("sha256").update(hash).digest("base64url").slice(0, 12);
  const token = await new SignJWT({ sub: user.id, method: "password", pv }).setProtectedHeader({ alg: "HS256" }).setIssuedAt().setExpirationTime("2d").sign(new TextEncoder().encode(process.env.SESSION_SECRET!));
  console.log(JSON.stringify({ userId: user.id, token }));
}
main().finally(() => prisma.$disconnect());
