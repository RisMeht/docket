import type { Metadata } from "next";
import { GuidePage } from "@/components/marketing/guide-page";
import { pageMeta } from "@/lib/seo";

export const metadata: Metadata = pageMeta({
  title: "A free planner for Canvas students",
  description: "Docket brings every Canvas assignment, due date, grade and teacher message into one calm planner, so you always know what's next. Free for students.",
  path: "/canvas-planner",
});

export default function CanvasPlannerPage() {
  return (
    <GuidePage
      path="/canvas-planner"
      faq={[
        { q: "Is Docket free?", a: "Yes. Docket is free for students, with no ads." },
        { q: "Does Docket work with my school's Canvas?", a: "If your school uses Canvas, yes. Find your school when you sign up, or paste your Canvas address." },
        { q: "Can I turn in assignments from Docket?", a: "Yes, for assignments that take files, text, links or recordings. They arrive in Canvas the same as if you used Canvas." },
        { q: "Is Docket made by Instructure?", a: "No. A student made Docket. It isn't affiliated with Instructure, the company behind Canvas." },
      ]}
      eyebrow="Canvas planner"
      title="Every Canvas class, in one planner."
      intro="Docket pulls your assignments, due dates, grades and teacher messages from Canvas and lays out your week, so you stop clicking through every class to find what's due."
      image="/landing/today.jpg"
      imageAlt="Docket's Today page showing what's due this week"
    >
      <h2>What Docket does with your Canvas</h2>
      <ul>
        <li><b>Today:</b> what&apos;s due today and this week, across every class, in order.</li>
        <li><b>Turn in from Docket:</b> upload files, write text, paste links or record, and it goes straight to Canvas.</li>
        <li><b>Grades:</b> every class&apos;s grade with what-if scores, so you can see what an assignment would do to it.</li>
        <li><b>Inbox:</b> announcements, teacher messages and comments on your work in one place.</li>
        <li><b>Your own tasks:</b> add anything else, with a due date, and it sits beside your assignments on the calendar.</li>
        <li><b>Reminders:</b> a heads-up before things are due, on your phone or computer.</li>
      </ul>
      <h2>How to set it up</h2>
      <ol>
        <li>Sign up free at docketplanner.me.</li>
        <li>Find your school (or paste your Canvas address).</li>
        <li>Connect with one click. Docket brings in your classes and work right away.</li>
      </ol>
      <h2>Does it work with my school?</h2>
      <p>Docket works with Canvas at high schools and colleges. If your school uses Canvas, you can connect it. Docket only reads what your own Canvas account can see, and it only changes Canvas when you ask it to, like turning something in.</p>
    </GuidePage>
  );
}
