import "dotenv/config";
import { prisma } from "../src/lib/prisma";
import bcrypt from "bcryptjs";
import { withAcceptance } from "../src/lib/legal";
import { SignJWT } from "jose";
import { createHash, randomBytes } from "node:crypto";

// Temporary demo student for marketing videos. Delete with: npx tsx scripts/seedtest-video.ts delete
const EMAIL = "seedtest-video@example.com";

async function main() {
  const old = await prisma.user.findUnique({ where: { email: EMAIL } });
  if (old) {
    await prisma.assignment.deleteMany({ where: { userId: old.id } });
    await prisma.discussionTopic.deleteMany({ where: { userId: old.id } });
    await prisma.canvasConversation.deleteMany({ where: { userId: old.id } });
    await prisma.canvasEvent.deleteMany({ where: { userId: old.id } });
    await prisma.note.deleteMany({ where: { userId: old.id } });
    await prisma.userActivityDay.deleteMany({ where: { userId: old.id } });
    await prisma.task.deleteMany({ where: { userId: old.id } });
    await prisma.course.deleteMany({ where: { userId: old.id } });
    await prisma.canvasConnection.deleteMany({ where: { userId: old.id } });
    await prisma.user.delete({ where: { id: old.id } }).catch((e) => console.error("user delete", e.message));
  }
  if (process.argv[2] === "delete") { console.log("deleted"); return; }
  // SEED_PASSWORD (optional) lets a local simulator log in; it is a throwaway test value for localhost only.
  const hash = await bcrypt.hash(process.env.SEED_PASSWORD || randomBytes(16).toString("hex"), 10);
  const user = await prisma.user.create({ data: { email: EMAIL, name: "Maya Chen", passwordHash: hash, timezone: "America/Los_Angeles", emailVerified: true, workspaceEmoji: withAcceptance(JSON.stringify({ setup: "done" }), "signup") } });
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
  const now = new Date(); if (!process.env.SEED_KEEP_TODAY && now.getHours() >= 20) { now.setDate(now.getDate() + 1); now.setHours(16, 0, 0, 0); }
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

  // Videos v3: past finished work (streak, XP, grades), inbox, announcements, events, notes.
  const past: [string, string, number, number, number][] = [
    ["AP Biology", "Enzyme lab questions", -12, 20, 19], ["English 11", "Reading check: ch. 3", -11, 10, 9], ["Precalculus", "Problem set 7.1", -10, 20, 18],
    ["US History", "Map quiz: the West", -9, 15, 14], ["Spanish III", "Vocab practice 4", -8, 10, 10], ["Chemistry", "Moles worksheet", -7, 20, 17],
    ["AP Biology", "Mitosis diagram", -6, 10, 10], ["English 11", "Gatsby ch. 4 quote log", -5, 15, 14], ["Precalculus", "Quiz 7A", -4, 30, 27],
    ["Chemistry", "Lab safety quiz", -3, 10, 10], ["US History", "Vocab: the Gilded Age", -2, 10, 10], ["Spanish III", "Diario #6", -1, 15, 15],
  ];
  for (const [i, [course, name, d, pts, sc]] of past.entries()) {
    await prisma.assignment.create({ data: { userId: user.id, courseId: ids[course], canvasId: `seedtest-p${i}`, name, dueAt: at(d, 23), pointsPossible: pts, submissionTypes: JSON.stringify(["online_upload"]), workflowState: "published", submissionStatus: "graded", submittedAt: at(d, 19), completedAt: at(d, 19), score: sc, grade: String(sc), htmlUrl: `https://seedtest.instructure.com/courses/p${i}/assignments/p${i}` } });
  }
  const chores = ["Pack gym bag", "Print essay draft", "Email Ms. Patel", "Review notecards", "Finish lab graph", "Read ch. 4", "Charge calculator", "Study Spanish vocab", "Organize binder"];
  for (const [d, title] of chores.entries()) await prisma.task.create({ data: { userId: user.id, title, completed: true, completedAt: at(-(d + 1), 18) } });
  for (let d = 0; d < 14; d++) { const day = new Date(Date.now() - d * 864e5).toISOString().slice(0, 10); await prisma.userActivityDay.create({ data: { userId: user.id, day, opens: 3, activeMinutes: 40 } }); }
  const ann: [string, string, string, string, number][] = [
    ["AP Biology", "Unit 4 test moved to Friday", "Hi all, the Unit 4 test is now on Friday so we have one more review day. Notecards are due Thursday.", "Ms. Patel", -0.1],
    ["English 11", "Essay draft rubric posted", "The rubric for the American Dream essay is in Files. Bring a printed draft on Thursday.", "Mr. Alvarez", -1],
    ["Chemistry", "Lab goggles reminder", "Wear closed-toe shoes and bring goggles for Thursday's lab.", "Dr. Kim", -2],
  ];
  for (const [i, [course, title, message, author, d]] of ann.entries()) {
    await prisma.discussionTopic.create({ data: { userId: user.id, courseId: ids[course], canvasId: `seedtest-ann${i}`, title, message: `<p>${message}</p>`, authorName: author, isAnnouncement: true, postedAt: new Date(Date.now() + d * 864e5) } });
  }
  const conv: [string, string, string, string, string, number][] = [
    ["US History", "Re: Primary source analysis", "Ms. Johnson", "Yes, you can use the letters from the reader. Cite the page numbers.", "unread", -0.05],
    ["Precalculus", "Office hours this week", "Mr. Nguyen", "I'm in room 214 Wednesday at lunch if you want to go over 7.3.", "unread", -0.5],
    ["Spanish III", "Presentación oral", "Sra. García", "¡Muy bien! Your topic is approved. Keep it to 3 minutes.", "read", -1.5],
  ];
  for (const [i, [course, subject, from, body, state, d]] of conv.entries()) {
    const when = new Date(Date.now() + d * 864e5).toISOString();
    await prisma.canvasConversation.create({ data: { userId: user.id, courseId: ids[course], canvasId: `seedtest-cv${i}`, subject, preview: body, participants: JSON.stringify([from, "Maya Chen"]), messagesJson: JSON.stringify([{ id: `seedtest-m${i}`, author: from, body, createdAt: when, attachments: [] }]), messageCount: 1, workflowState: state, contextName: course, lastMessageAt: new Date(when) } });
  }
  const ev: [string, string, number, number, number][] = [["AP Biology", "Review session", 3, 15, 16], ["Chemistry", "Lab day", 4, 10, 11], ["US History", "Library visit", 2, 13, 14]];
  for (const [i, [course, title, d, h1, h2]] of ev.entries()) {
    await prisma.canvasEvent.create({ data: { userId: user.id, courseId: ids[course], canvasId: `seedtest-ev${i}`, title, startAt: at(d, h1, 0), endAt: at(d, h2, 0), contextName: course } });
  }
  await prisma.note.create({ data: { userId: user.id, title: "Unit 4: cell respiration", courseId: ids["AP Biology"], pinned: true, body: "Glycolysis happens in the cytoplasm and makes 2 ATP.\nThe Krebs cycle happens in the mitochondrial matrix.\nThe electron transport chain makes most of the ATP (about 34).\nOxygen is the final electron acceptor.\nFermentation lets glycolysis continue without oxygen." } });
  await prisma.task.create({ data: { userId: user.id, title: "Study group for bio test", dueAt: at(4, 16, 0), estimateMinutes: 60 } });
  await prisma.task.create({ data: { userId: user.id, title: "Turn in field trip form", dueAt: at(1, 8, 0) } });
  const { grantGems } = await import("../src/lib/rewards/server"); await grantGems(user.id, 1240).catch((e) => console.error("gems", e.message));
  const pv = createHash("sha256").update(hash).digest("base64url").slice(0, 12);
  const token = await new SignJWT({ sub: user.id, method: "password", pv }).setProtectedHeader({ alg: "HS256" }).setIssuedAt().setExpirationTime("2d").sign(new TextEncoder().encode(process.env.SESSION_SECRET!));
  console.log(JSON.stringify({ userId: user.id, token }));
}
main().finally(() => prisma.$disconnect());
