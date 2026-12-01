import type { Metadata } from "next";
import { GuidePage } from "@/components/marketing/guide-page";
import { pageMeta } from "@/lib/seo";

export const metadata: Metadata = pageMeta({
  title: "See every Canvas assignment in one to-do list",
  description: "Stop clicking into each class. Docket puts every Canvas assignment from every class in one to-do list, soonest first, and lets you check things off. Free for students.",
  path: "/canvas-to-do-list",
});

export default function CanvasToDoListPage() {
  return (
    <GuidePage
      path="/canvas-to-do-list"
      faq={[
        { q: "How do I see all my Canvas assignments in one place?", a: "Connect Canvas to Docket. Its Today page lists the work from all your classes together, sorted by when it's due." },
        { q: "Does it show missing work?", a: "Yes. Missing assignments are marked so they don't get lost." },
        { q: "Can I add things that aren't on Canvas?", a: "Yes. Add your own tasks with a due date and they go in the same list and on the calendar." },
        { q: "Is it free?", a: "Yes. Docket is free for students, with no ads." },
      ]}
      eyebrow="Canvas to-do list"
      title="Every Canvas assignment, in one to-do list."
      intro="Canvas spreads your work across every class. Docket gathers it into one list, soonest first, so you can see everything that's due and check it off."
      image="/landing/today.jpg"
      imageAlt="Docket's to-do list of Canvas assignments from every class"
    >
      <h2>One list instead of eight tabs</h2>
      <p>Each class keeps its own assignments, modules and announcements, so it&apos;s easy to miss a small one. Docket brings in the work from every class and sorts it by due date: today, tomorrow, this week and later.</p>
      <h2>What&apos;s in the list</h2>
      <ul>
        <li><b>Assignments, quizzes and discussions</b> from every class.</li>
        <li><b>Missing work</b> marked clearly.</li>
        <li><b>Your own tasks</b> mixed in with your Canvas work.</li>
        <li><b>Turn it in from the list:</b> open an assignment, drop your file and it goes to Canvas.</li>
      </ul>
      <h2>Set it up</h2>
      <ol>
        <li>Sign up free at docketplanner.me.</li>
        <li>Find your school and connect Canvas.</li>
        <li>Your to-do list fills in right away and stays up to date.</li>
      </ol>
    </GuidePage>
  );
}
