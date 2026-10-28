// Synthetic week for the landing-page film. Replaces the courses, assignments
// and tasks of ONE local account (FILM_EMAIL, default the local QA account).
// Usage: FILM_EMAIL=redesign-qa@example.test npx tsx scripts/landing-shots/film-seed.ts
import "dotenv/config";
import { prisma } from "../../src/lib/prisma";

const EMAIL = process.env.FILM_EMAIL ?? "redesign-qa@example.test";

async function main() {
  const user = await prisma.user.findUnique({ where: { email: EMAIL } });
  if (!user) throw new Error(`No local user ${EMAIL}`);
  await prisma.assignment.deleteMany({ where: { userId: user.id } });
  await prisma.task.deleteMany({ where: { userId: user.id } });
  await prisma.course.deleteMany({ where: { userId: user.id } });

  // Shows a school in the sidebar like a connected student would see. An
  // extension-style connection has no token, so nothing ever calls Canvas.
  await prisma.canvasConnection.upsert({
    where: { userId: user.id },
    create: { userId: user.id, baseUrl: "https://northfield.instructure.com", connectionSource: "extension", canvasName: "Maya Chen", lastSyncedAt: new Date(), lastSyncStatus: "success" },
    update: { baseUrl: "https://northfield.instructure.com", connectionSource: "extension", encryptedToken: null, lastSyncedAt: new Date(), lastSyncStatus: "success" },
  });

  const course = (n: number, name: string, courseCode: string, color: string) =>
    prisma.course.create({ data: { userId: user.id, canvasId: `film-${n}`, name, courseCode, term: "Fall 2026", color } });
  const [bio, calc, eng, hist, chem, span] = await Promise.all([
    course(1, "AP Biology", "AP Biology", "#3fae7a"),
    course(2, "Calculus BC", "Calculus BC", "#4c7eff"),
    course(3, "English 11", "English 11", "#e0884a"),
    course(4, "US History", "US History", "#b27ae6"),
    course(5, "Chemistry", "Chemistry", "#2fa9c4"),
    course(6, "Spanish IV", "Spanish IV", "#e05f84"),
  ]);

  const now = new Date();
  const at = (day: number, hour: number, minute = 0) => { const d = new Date(now); d.setDate(d.getDate() + day); d.setHours(hour, minute, 0, 0); return d; };
  let id = 9000;
  const a = (courseId: string, name: string, dueAt: Date, types: string[], description: string, points = 20, extra: object = {}) => ({
    userId: user.id, courseId, canvasId: `film-${id++}`, name, description, dueAt, pointsPossible: points,
    submissionTypes: JSON.stringify(types), workflowState: "published", submissionStatus: "unsubmitted", ...extra,
  });

  const rows = [
    a(eng.id, "Gatsby Chapter 9 Response", at(1, 16), ["online_text_entry"],
      "<p>Write a 300 to 400 word response to Chapter 9.</p><p>Choose one image from the chapter, such as the green light or the closing lines, and explain what it suggests about Gatsby's dream. Use at least two short quotations.</p><p>Write it directly in the text box. Your name and class period go at the top.</p>", 25),
    a(bio.id, "Cell Respiration Lab", at(1, 22, 59), ["online_upload"],
      "<p>Include your observations, results table and a short conclusion. Submit one PDF.</p>", 30),
    a(calc.id, "Problem Set 7", at(2, 8), ["online_upload"], "<p>Section 4.3, problems 1 to 24, odd only. Show your work.</p>", 20, { starred: true }),
    a(hist.id, "Reconstruction DBQ Outline", at(2, 23, 59), ["online_text_entry", "online_url"], "<p>A thesis and three body paragraph plans, each with two documents.</p>", 15),
    a(chem.id, "Stoichiometry Quiz", at(3, 9), ["online_quiz"], "<p>Twenty minutes, one attempt.</p>", 20),
    a(span.id, "Voces Podcast Episode", at(4, 23, 59), ["online_url"], "<p>Share a link to your two minute episode.</p>", 20),
    a(eng.id, "Vocabulary Unit 6", at(5, 8), ["online_text_entry"], "<p>Write a sentence for each word.</p>", 10),
    a(bio.id, "Unit 3 Review Sheet", at(6, 8), ["online_upload"], "<p>Complete both sides.</p>", 10),
    a(calc.id, "Problem Set 6", at(-2, 8), ["online_upload"], "<p>Section 4.2.</p>", 20, { submissionStatus: "graded", submittedAt: at(-3, 20), score: 19, grade: "19" }),
    a(hist.id, "Primary Source Reading", at(-1, 23, 59), ["online_text_entry"], "<p>Two paragraphs.</p>", 10, { submissionStatus: "submitted", submittedAt: at(-1, 21) }),
    // Afternoon and evening work across the week, so the calendar still
    // reads as a real week in landing-page captures.
    a(span.id, "Vocabulario Quiz", at(-2, 15, 30), ["online_quiz"], "<p>Unit 3 words.</p>", 10, { submissionStatus: "graded", submittedAt: at(-2, 15), score: 9, grade: "9" }),
    a(chem.id, "Pre-lab Questions", at(-1, 17), ["online_text_entry"], "<p>Answer the five pre-lab questions.</p>", 5, { submissionStatus: "submitted", submittedAt: at(-1, 16, 30) }),
    a(hist.id, "Chapter 14 Reading Notes", at(0, 18), ["online_upload"], "<p>Cornell notes for chapter 14.</p>", 10),
    a(calc.id, "Related Rates Practice", at(2, 19, 30), ["online_upload"], "<p>Worksheet 4.4.</p>", 10),
    a(bio.id, "Enzyme Lab Reflection", at(3, 16), ["online_text_entry"], "<p>One paragraph.</p>", 5),
    a(eng.id, "Poetry Annotation", at(4, 20), ["online_upload"], "<p>Annotate the two poems.</p>", 10),
  ];
  for (const data of rows) await prisma.assignment.create({ data });
  await prisma.task.create({ data: { userId: user.id, title: "Return library books", dueAt: at(3, 15) } });
  await prisma.task.create({ data: { userId: user.id, title: "Study group for the chemistry quiz", dueAt: at(2, 18), courseId: chem.id } });
  console.log(`Film week ready for ${EMAIL}: 6 classes, ${rows.length} assignments`);
}

main().finally(() => prisma.$disconnect());
