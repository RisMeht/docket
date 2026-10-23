import "dotenv/config";
import { prisma } from "../src/lib/prisma";

const SEED_EMAIL = process.env.SEED_EMAIL ?? "smoketest@example.com";

async function main() {
  const user = await prisma.user.findUnique({ where: { email: SEED_EMAIL } });
  if (!user) {
    console.error(`No user with email ${SEED_EMAIL} — sign up first, then re-run this seed.`);
    process.exit(1);
  }

  await prisma.assignment.deleteMany({ where: { userId: user.id } });
  await prisma.course.deleteMany({ where: { userId: user.id } });

  const courses = await Promise.all([
    prisma.course.create({
      data: { userId: user.id, canvasId: "1001", name: "Intro to Computer Science", courseCode: "CS 101", term: "Fall 2026", color: "#4C7EFF" },
    }),
    prisma.course.create({
      data: { userId: user.id, canvasId: "1002", name: "American Literature", courseCode: "ENG 210", term: "Fall 2026", color: "#34D399" },
    }),
    prisma.course.create({
      data: { userId: user.id, canvasId: "1003", name: "Physics II", courseCode: "PHYS 140", term: "Fall 2026", color: "#F5A524" },
    }),
    prisma.course.create({
      data: { userId: user.id, canvasId: "1004", name: "Intro to Marketing", courseCode: "BUS 310", term: "Fall 2026", color: "#A78BFA" },
    }),
  ]);
  const [cs, eng, phys, bus] = courses;

  const now = new Date();
  const hours = (n: number) => new Date(now.getTime() + n * 3600_000);
  const days = (n: number) => new Date(now.getTime() + n * 86_400_000);

  let canvasId = 5000;
  const next = () => String(canvasId++);

  const rows: Parameters<typeof prisma.assignment.create>[0]["data"][] = [
    // Missing: past due, unsubmitted, Canvas flagged missing
    {
      userId: user.id, courseId: cs.id, canvasId: next(),
      name: "Problem Set 4", description: "<p>Complete problems 1-12 from Chapter 5. Show your work.</p>",
      dueAt: days(-3), pointsPossible: 50, submissionTypes: JSON.stringify(["online_upload"]),
      workflowState: "published", submissionStatus: "unsubmitted", missingFlag: true,
    },
    // Overdue but not Canvas-flagged missing (our own fallback)
    {
      userId: user.id, courseId: phys.id, canvasId: next(),
      name: "Lab Report 2", description: "<p>Write up your findings from the pendulum experiment.</p>",
      dueAt: days(-1), pointsPossible: 30, submissionTypes: JSON.stringify(["online_text_entry"]),
      workflowState: "published", submissionStatus: "unsubmitted", missingFlag: false,
    },
    // Due today
    {
      userId: user.id, courseId: eng.id, canvasId: next(),
      name: "Reading Response — Ch. 9", description: "<p>500 words on the themes in Chapter 9.</p>",
      dueAt: hours(6), pointsPossible: 10, submissionTypes: JSON.stringify(["online_text_entry"]),
      workflowState: "published", submissionStatus: "unsubmitted",
    },
    {
      userId: user.id, courseId: cs.id, canvasId: next(),
      name: "Quiz 3 — Recursion", description: "<p>Timed quiz, 20 minutes.</p>",
      dueAt: hours(10), pointsPossible: 20, submissionTypes: JSON.stringify(["online_quiz"]),
      workflowState: "published", submissionStatus: "unsubmitted",
    },
    // Completed (submitted)
    {
      userId: user.id, courseId: phys.id, canvasId: next(),
      name: "Lab Report 1", description: "<p>Free fall experiment writeup.</p>",
      dueAt: days(-8), pointsPossible: 30, submissionTypes: JSON.stringify(["online_upload"]),
      workflowState: "published", submissionStatus: "graded", submittedAt: days(-9), score: 27, grade: "27",
    },
    {
      userId: user.id, courseId: bus.id, canvasId: next(),
      name: "Market Research Summary", description: "<p>Summarize your findings from the survey.</p>",
      dueAt: days(-5), pointsPossible: 25, submissionTypes: JSON.stringify(["online_upload"]),
      workflowState: "published", submissionStatus: "submitted", submittedAt: days(-6),
    },
    // Excused
    {
      userId: user.id, courseId: eng.id, canvasId: next(),
      name: "In-class Essay", description: "<p>Written during class time.</p>",
      dueAt: days(-4), pointsPossible: 15, submissionTypes: JSON.stringify(["on_paper"]),
      workflowState: "published", submissionStatus: "unsubmitted", excused: true,
    },
    // Upcoming
    {
      userId: user.id, courseId: bus.id, canvasId: next(),
      name: "Group Project Proposal", description: "<p>Outline your team's product idea and target market.</p>",
      dueAt: days(4), pointsPossible: 40, submissionTypes: JSON.stringify(["online_upload"]),
      workflowState: "published", submissionStatus: "unsubmitted",
    },
    {
      userId: user.id, courseId: cs.id, canvasId: next(),
      name: "Problem Set 5", description: "<p>Binary trees and traversal algorithms.</p>",
      dueAt: days(7), pointsPossible: 50, submissionTypes: JSON.stringify(["online_upload"]),
      workflowState: "published", submissionStatus: "unsubmitted",
    },
    {
      userId: user.id, courseId: phys.id, canvasId: next(),
      name: "Midterm Exam", description: "<p>Covers chapters 1-6. Bring a calculator.</p>",
      dueAt: days(10), pointsPossible: 100, submissionTypes: JSON.stringify(["online_quiz"]),
      workflowState: "published", submissionStatus: "unsubmitted",
    },
    {
      userId: user.id, courseId: eng.id, canvasId: next(),
      name: "Final Essay Draft", description: "<p>First draft of your final essay — 1500 words minimum.</p>",
      dueAt: days(14), pointsPossible: 60, submissionTypes: JSON.stringify(["online_text_entry", "online_upload"]),
      workflowState: "published", submissionStatus: "unsubmitted",
    },
    // No due date
    {
      userId: user.id, courseId: bus.id, canvasId: next(),
      name: "Read: Marketing Fundamentals Ch. 1-2",
      description: "<p>Background reading — no submission required.</p>",
      dueAt: null, pointsPossible: null, submissionTypes: JSON.stringify(["none"]),
      workflowState: "published", submissionStatus: null,
    },
    // Non-submittable type, due in the past — should NOT be overdue
    {
      userId: user.id, courseId: cs.id, canvasId: next(),
      name: "Watch: Guest Lecture Recording",
      description: "<p>Optional viewing, not graded.</p>",
      dueAt: days(-2), pointsPossible: null, submissionTypes: JSON.stringify(["not_graded"]),
      workflowState: "published", submissionStatus: null,
    },
  ];

  for (const data of rows) {
    await prisma.assignment.create({ data });
  }

  // Star and prioritize a couple, to exercise Docket-only fields visually.
  const starMe = await prisma.assignment.findFirst({ where: { userId: user.id, name: "Midterm Exam" } });
  if (starMe) await prisma.assignment.update({ where: { id: starMe.id }, data: { starred: true, priority: "high" } });

  // Inbox: announcements, a discussion and teacher messages, so the Inbox
  // and the class pages have something to show.
  await prisma.discussionTopic.deleteMany({ where: { userId: user.id } });
  await prisma.canvasConversation.deleteMany({ where: { userId: user.id } });
  const topics = [
    { course: phys, title: "Midterm moved to next Friday", message: "<p>Hi all, the midterm is now next Friday in class. Review session on Wednesday at lunch in room 204.</p>", authorName: "Dr. Alvarez", isAnnouncement: true, postedAt: hours(-2) },
    { course: eng, title: "Reading for next week", message: "<p>Please read chapters 10 and 11 of The Great Gatsby before Monday. Come with two questions.</p>", authorName: "Ms. Rivera", isAnnouncement: true, postedAt: days(-1) },
    { course: cs, title: "Lab computers are back", message: "<p>The lab is open again after the update. Bring your login card.</p>", authorName: "Mr. Okafor", isAnnouncement: true, postedAt: days(-3) },
    { course: bus, title: "Week 8 discussion: brand loyalty", message: "<p>Pick a brand you are loyal to and explain why in 150 words. Reply to two classmates.</p>", authorName: "Mrs. Chen", isAnnouncement: false, postedAt: days(-2) },
  ];
  for (const t of topics) {
    await prisma.discussionTopic.create({
      data: { userId: user.id, courseId: t.course.id, canvasId: next(), title: t.title, message: t.message, authorName: t.authorName, isAnnouncement: t.isAnnouncement, postedAt: t.postedAt, discussionType: "threaded" },
    });
  }
  const convos = [
    { course: eng, subject: "Your essay draft", from: "Ms. Rivera", body: "Strong thesis. Tighten the second paragraph and cite page numbers, then you're set.", at: hours(-5), unread: true },
    { course: phys, subject: "Lab partner for Thursday", from: "Dr. Alvarez", body: "You'll be with Sam for the pendulum lab. Please bring a stopwatch if you have one.", at: days(-1), unread: true },
    { course: cs, subject: "Re: extension request", from: "Mr. Okafor", body: "That's fine, you can hand Problem Set 4 in by Sunday night.", at: days(-4), unread: false },
  ];
  for (const c of convos) {
    const messages = [{ id: next(), author: c.from, body: c.body, createdAt: c.at.toISOString(), attachments: [] }];
    await prisma.canvasConversation.create({
      data: { userId: user.id, courseId: c.course.id, canvasId: next(), subject: c.subject, preview: c.body, participants: JSON.stringify([c.from, user.name ?? "You"]), messagesJson: JSON.stringify(messages), messageCount: 1, workflowState: c.unread ? "unread" : "read", contextName: c.course.name, lastMessageAt: c.at },
    });
  }

  // A few notes and tasks of the student's own.
  await prisma.note.deleteMany({ where: { userId: user.id } });
  await prisma.task.deleteMany({ where: { userId: user.id } });
  await prisma.note.create({ data: { userId: user.id, courseId: phys.id, title: "Midterm topics", body: "Kinematics, forces, energy, momentum. Redo the practice set from chapter 6.", pinned: true } });
  await prisma.note.create({ data: { userId: user.id, courseId: eng.id, title: "Gatsby themes", body: "The green light, class and money, the past. Find quotes for each." } });
  await prisma.task.create({ data: { userId: user.id, title: "Email Mrs. Chen about the group project", dueAt: hours(20) } });
  await prisma.task.create({ data: { userId: user.id, title: "Print lab handout", dueAt: days(2), courseId: phys.id } });

  console.log(`Seeded ${courses.length} courses and ${rows.length} assignments for ${SEED_EMAIL}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
