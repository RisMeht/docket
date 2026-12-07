import type { Metadata } from "next";
import Link from "next/link";
import { GuidePage } from "@/components/marketing/guide-page";
import { pageMeta } from "@/lib/seo";

export const metadata: Metadata = pageMeta({
  title: "A free assignment tracker for students on Canvas",
  description: "Track every assignment from every class without a spreadsheet. Docket pulls your Canvas assignments in, marks what's missing and what's done, and tracks your grades.",
  path: "/assignment-tracker",
});

export default function AssignmentTrackerPage() {
  return (
    <GuidePage
      path="/assignment-tracker"
      faq={[
        { q: "Is this better than a spreadsheet?", a: "A spreadsheet works if you keep it updated. Docket updates itself from Canvas, so new work, changed due dates and grades show up without you typing anything." },
        { q: "Can I see what I've finished?", a: "Yes. Checked-off work moves to Completed, and anything turned in on Canvas is marked as done." },
        { q: "Does it track tests too?", a: "Quizzes on Canvas come in on their own. For paper tests, add a task with the date and a reminder." },
        { q: "Is it free?", a: "Yes. Docket is free for students, with no ads." },
      ]}
      eyebrow="Assignment tracker"
      title="Every assignment, tracked for you."
      intro="An assignment tracker only works if it's complete. Docket gets every assignment from Canvas, so nothing is left out, and shows what's due, missing and done."
      image="/landing/today.jpg"
      imageAlt="Docket tracking assignments from every Canvas class"
    >
      <h2>What a good assignment tracker needs</h2>
      <ul>
        <li><b>Everything in it.</b> One missing assignment makes the whole tracker untrustworthy.</li>
        <li><b>Status at a glance:</b> to do, missing, turned in, graded.</li>
        <li><b>Sorted by what&apos;s due,</b> not by class.</li>
        <li><b>Grades next to the work,</b> so you know what matters most.</li>
      </ul>
      <h2>How Docket tracks your work</h2>
      <p>Docket reads your assignments from Canvas and keeps checking for changes. Today shows what&apos;s due and what&apos;s missing. Upcoming shows the rest of the week. Completed keeps a record of what you&apos;ve done. Grades shows every class&apos;s score, with what-if scores if you want to plan for a final.</p>
      <h2>If you prefer a spreadsheet</h2>
      <p>Use columns for class, assignment, due date, status and grade, sort by due date, and update it every day. Our guide to <Link href="/resources/organize-canvas-assignments">organizing Canvas assignments</Link> has more on this. If keeping it up to date is the hard part, let Docket do it.</p>
      <h2>Set it up</h2>
      <ol>
        <li>Sign up free at docketplanner.me.</li>
        <li>Connect your school&apos;s Canvas.</li>
        <li>Your tracker fills in on its own.</li>
      </ol>
    </GuidePage>
  );
}
