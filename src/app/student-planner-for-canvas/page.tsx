import type { Metadata } from "next";
import Link from "next/link";
import { GuidePage } from "@/components/marketing/guide-page";
import { pageMeta } from "@/lib/seo";

export const metadata: Metadata = pageMeta({
  title: "A student planner that syncs with Canvas automatically",
  description: "Stop copying assignments into a planner. Docket syncs with Canvas and fills in every class's assignments, due dates and grades for you. Free for students.",
  path: "/student-planner-for-canvas",
});

export default function StudentPlannerForCanvasPage() {
  return (
    <GuidePage
      path="/student-planner-for-canvas"
      faq={[
        { q: "How does the sync work?", a: "When you connect Canvas, Docket reads your classes, assignments, due dates, grades and announcements from your account, then keeps checking for changes. New work and changed due dates show up on their own." },
        { q: "Does it change anything in Canvas?", a: "Only when you ask it to, like turning in an assignment. Checking things off or adding your own tasks stays in Docket." },
        { q: "Can I add things that aren't on Canvas?", a: "Yes. Add tests, club deadlines or anything else, with a due date and a reminder. They sit next to your Canvas work." },
        { q: "Does it work on my phone?", a: "Yes. Docket works in any browser. On a phone, add it to your home screen and it opens like an app, with notifications." },
      ]}
      eyebrow="Student planner for Canvas"
      title="The planner that fills itself in."
      intro="Paper planners and most planner apps need you to copy every assignment by hand. Docket syncs with Canvas, so your planner is already full when you open it."
      image="/landing/calendar-week.jpg"
      imageAlt="Docket's week calendar filled in from Canvas"
    >
      <h2>Why sync matters</h2>
      <p>The most common reason a planner gets abandoned is the typing. After two weeks of copying assignments from six classes, most students stop. A planner that syncs with Canvas skips that step, and it catches what you would have missed: a teacher moving a due date, or a quiz posted late at night.</p>
      <h2>What comes in from Canvas</h2>
      <ul>
        <li>Assignments, quizzes and discussions from every class, with due dates.</li>
        <li>Missing and late work, marked clearly.</li>
        <li>Grades for each class, plus what-if scores.</li>
        <li>Announcements and teacher messages in one inbox.</li>
      </ul>
      <h2>What you add</h2>
      <ul>
        <li>Your own tasks, tests and reminders.</li>
        <li>How long things take, so you can see how many hours of homework the week holds.</li>
        <li>Tonight&apos;s plan: pick what you&apos;ll do and see when you&apos;ll finish.</li>
      </ul>
      <p>New to planning? Start with <Link href="/resources/organize-your-school-week">how to organize your school week</Link>.</p>
      <h2>Set it up</h2>
      <ol>
        <li>Sign up free at docketplanner.me.</li>
        <li>Find your school and connect Canvas.</li>
        <li>Your planner fills in right away and stays up to date.</li>
      </ol>
    </GuidePage>
  );
}
