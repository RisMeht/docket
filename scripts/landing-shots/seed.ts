/**
 * Fills a local demo student ("Maya Chen") with believable high school
 * classes, so the landing page's screenshots show a real-looking week.
 * Local dev database only. Run with:
 *   SEED_EMAIL=maya@example.test npx tsx scripts/landing-shots/seed.ts
 * after signing that account up on localhost.
 */
import "dotenv/config";
import { DateTime } from "luxon";
import { prisma } from "../../src/lib/prisma";

const EMAIL = process.env.SEED_EMAIL ?? "maya@example.test";
const TZ = "America/Los_Angeles";

async function main() {
  const user = await prisma.user.findUnique({ where: { email: EMAIL } });
  if (!user) throw new Error(`Sign up ${EMAIL} on localhost first`);
  await prisma.user.update({ where: { id: user.id }, data: { name: "Maya Chen", timezone: TZ, emailVerified: true } });
  for (const m of [prisma.assignment, prisma.discussionTopic, prisma.canvasConversation, prisma.note, prisma.task] as unknown as { deleteMany: (a: unknown) => Promise<unknown> }[]) await m.deleteMany({ where: { userId: user.id } });
  await prisma.course.deleteMany({ where: { userId: user.id } });
  await prisma.canvasConnection.deleteMany({ where: { userId: user.id } });
  await prisma.canvasConnection.create({ data: { userId: user.id, baseUrl: "https://canvas.school.edu", connectionSource: "extension", canvasName: "Maya Chen", lastSyncedAt: new Date(), lastSyncStatus: "success" } });

  let n = 9000;
  const id = () => String(n++);
  const now = DateTime.now().setZone(TZ);
  const at = (days: number, h: number, m = 0) => now.plus({ days }).set({ hour: h, minute: m, second: 0, millisecond: 0 }).toJSDate();

  const mk = (name: string, courseCode: string, color: string, currentGrade: string | null, currentScore: number | null) =>
    prisma.course.create({ data: { userId: user.id, canvasId: id(), name, courseCode, term: "Fall 2026", color, currentGrade, currentScore } });
  const bio = await mk("AP Biology", "AP BIO", "#34d399", "A", 94.6);
  const calc = await mk("Calculus BC", "CALC BC", "#4c7eff", "A-", 91.2);
  const eng = await mk("English 11", "ENG 11", "#f5a524", "A", 95.1);
  const hist = await mk("US History", "US HIST", "#f2777a", "B+", 88.4);
  const span = await mk("Spanish IV", "SPAN 4", "#22b8cf", "A-", 90.7);

  type A = { c: { id: string }; name: string; due: Date; pts: number; types: string[]; desc?: string; done?: boolean; score?: number; missing?: boolean };
  const rows: A[] = [
    { c: bio, name: "Cell Respiration Lab", due: at(0, 23, 59), pts: 20, types: ["online_upload"], desc: "<p>Write up your yeast respiration lab. Include your data table, a graph of CO₂ over time and a two-paragraph conclusion. PDF only.</p>" },
    { c: eng, name: "Gatsby Ch. 5 Response", due: at(1, 8, 0), pts: 10, types: ["online_text_entry"], desc: "<p>In 300 to 400 words: what does the reunion in chapter 5 reveal about Gatsby's dream? Quote the text at least twice.</p>" },
    { c: calc, name: "Problem Set 7", due: at(1, 23, 59), pts: 25, types: ["online_upload"] },
    { c: hist, name: "Reconstruction DBQ", due: at(3, 23, 59), pts: 50, types: ["online_upload"] },
    { c: span, name: "Vocabulario 6 Quiz", due: at(4, 9, 30), pts: 15, types: ["online_quiz"] },
    { c: bio, name: "Unit 4 Reading Notes", due: at(6, 23, 59), pts: 10, types: ["online_text_entry"] },
    { c: calc, name: "Unit 2 Quiz Corrections", due: at(-2, 23, 59), pts: 10, types: ["online_upload"], missing: true },
    { c: bio, name: "Lab Report 2", due: at(-6, 23, 59), pts: 50, types: ["online_upload"], done: true, score: 47 },
    { c: calc, name: "Chapter 4 Test", due: at(-5, 9, 0), pts: 100, types: ["on_paper"], done: true, score: 92 },
    { c: hist, name: "DBQ Outline", due: at(-4, 23, 59), pts: 20, types: ["online_upload"], done: true, score: 18 },
    { c: eng, name: "Essay 1: Voice", due: at(-3, 23, 59), pts: 50, types: ["online_upload"], done: true, score: 47 },
    { c: span, name: "Presentación oral", due: at(-1, 10, 0), pts: 30, types: ["on_paper"], done: true, score: 27 },
  ];
  for (const r of rows) {
    await prisma.assignment.create({
      data: {
        userId: user.id, courseId: r.c.id, canvasId: id(), name: r.name, description: r.desc ?? null, dueAt: r.due, pointsPossible: r.pts,
        submissionTypes: JSON.stringify(r.types), workflowState: "published",
        submissionStatus: r.done ? "graded" : r.missing ? "unsubmitted" : null,
        submittedAt: r.done ? new Date(r.due.getTime() - 3600_000) : null,
        score: r.score ?? null, grade: r.score != null ? String(r.score) : null, missingFlag: !!r.missing,
        completedAt: r.done ? new Date(r.due.getTime() - 3600_000) : null,
      },
    });
  }

  const ann = [
    { c: calc, title: "Test moved to Thursday", msg: "<p>Hi all, the Unit 3 test is now Thursday. Review session Wednesday at lunch in room 204.</p>", by: "Ms. Rivera", at: at(0, 14, 10), a: true },
    { c: eng, title: "Reading for next week", msg: "<p>Finish chapters 6 and 7 before Monday. Bring two questions for discussion.</p>", by: "Mr. Hale", at: at(-1, 16, 0), a: true },
    { c: bio, title: "Lab safety reminder", msg: "<p>Goggles on for Thursday's enzyme lab. No open-toed shoes.</p>", by: "Dr. Okafor", at: at(-2, 9, 0), a: true },
  ];
  for (const t of ann) await prisma.discussionTopic.create({ data: { userId: user.id, courseId: t.c.id, canvasId: id(), title: t.title, message: t.msg, authorName: t.by, isAnnouncement: t.a, postedAt: t.at, discussionType: "threaded" } });

  const convos = [
    { c: bio, subject: "Lab Report 2", from: "Dr. Okafor", body: "Great data. Add units to table 2 and you're set for the next one.", at: at(0, 15, 20), unread: true },
    { c: eng, subject: "Your essay", from: "Mr. Hale", body: "Strong voice in the opening. Let's talk about the conclusion in class tomorrow.", at: at(-1, 18, 5), unread: false },
  ];
  for (const c of convos) {
    const messages = [{ id: id(), author: c.from, body: c.body, createdAt: c.at.toISOString(), attachments: [] }];
    await prisma.canvasConversation.create({ data: { userId: user.id, courseId: c.c.id, canvasId: id(), subject: c.subject, preview: c.body, participants: JSON.stringify([c.from, "Maya Chen"]), messagesJson: JSON.stringify(messages), messageCount: 1, workflowState: c.unread ? "unread" : "read", contextName: (await prisma.course.findUnique({ where: { id: c.c.id } }))!.name, lastMessageAt: c.at } });
  }
  await prisma.task.create({ data: { userId: user.id, title: "Study for bio quiz", dueAt: at(2, 19, 0), courseId: bio.id } });
  await prisma.note.create({ data: { userId: user.id, courseId: hist.id, title: "DBQ thesis ideas", body: "Reconstruction as a promise that wasn't kept: amendments vs. Black Codes.", pinned: true } });
  console.log("Seeded Maya Chen");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
}).finally(() => prisma.$disconnect());
