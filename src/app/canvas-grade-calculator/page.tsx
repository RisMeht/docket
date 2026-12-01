import type { Metadata } from "next";
import { GuidePage } from "@/components/marketing/guide-page";
import { pageMeta } from "@/lib/seo";

export const metadata: Metadata = pageMeta({
  title: "Canvas grade calculator with what-if scores",
  description: "See every Canvas class grade in one place and try what-if scores to find out what you need on the next test. Free for students.",
  path: "/canvas-grade-calculator",
});

export default function CanvasGradeCalculatorPage() {
  return (
    <GuidePage
      path="/canvas-grade-calculator"
      eyebrow="Canvas grade calculator"
      title="What do I need on the final?"
      intro="Docket shows every Canvas class grade in one place, and lets you try what-if scores on any assignment to see exactly what it would do to your grade."
      image="/landing/grades.jpg"
      imageAlt="Docket's Grades page with every class grade and recent scores"
      faq={[
        { q: "Does it use my class's real weights?", a: "Yes. Docket uses the assignment groups and weights your teacher set in Canvas, the same way Canvas works out your grade." },
        { q: "Does trying a what-if score change anything in Canvas?", a: "No. What-if scores only live in Docket, so nothing changes for your teacher." },
        { q: "Is it free?", a: "Yes. Docket is free for students." },
      ]}
    >
      <h2>Every grade, one page</h2>
      <p>The Grades page shows each class with its letter grade and percentage, plus the work that was graded most recently, so you can see where you stand without opening every class.</p>
      <h2>Try a what-if score</h2>
      <ol>
        <li>Open a class on the Grades page.</li>
        <li>Type a score you might get on an upcoming test or a missing assignment.</li>
        <li>See your new class grade right away, using your class&apos;s real weights.</li>
      </ol>
      <h2>Know when a grade comes in</h2>
      <p>Turn on notifications and Docket tells you when a new grade is posted, so you don&apos;t have to keep checking.</p>
    </GuidePage>
  );
}
