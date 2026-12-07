import type { Metadata } from "next";
import Link from "next/link";
import { GuidePage } from "@/components/marketing/guide-page";
import { pageMeta } from "@/lib/seo";

export const metadata: Metadata = pageMeta({
  title: "See all your Canvas due dates in one list",
  description: "Every Canvas due date from every class, in one list sorted by when it's due. See this week at a glance, spot the crunch and never miss a deadline. Free for students.",
  path: "/canvas-due-dates",
});

export default function CanvasDueDatesPage() {
  return (
    <GuidePage
      path="/canvas-due-dates"
      faq={[
        { q: "Why don't all my due dates show up in Canvas's To Do list?", a: "The To Do list only shows a few items, and only work with a due date your teacher set as an assignment. Docket shows every dated assignment, quiz and discussion across all your classes." },
        { q: "What if a teacher changes a due date?", a: "Docket keeps syncing with Canvas, so the new date shows up on its own." },
        { q: "Can I get reminders before things are due?", a: "Yes. Turn on notifications and Docket reminds you before work is due." },
        { q: "Can I put due dates in Google Calendar?", a: "Yes. Docket can sync with Google Calendar, so your due dates sit next to the rest of your life." },
      ]}
      eyebrow="Canvas due dates"
      title="Every Canvas due date. One list."
      intro="Each Canvas class keeps its own due dates. Docket lines them all up, soonest first, so you can see your whole week in a few seconds."
      image="/landing/calendar-week.jpg"
      imageAlt="Every Canvas due date for the week in Docket's calendar"
    >
      <h2>The problem with finding due dates in Canvas</h2>
      <p>Due dates live inside each class. The Dashboard&apos;s To Do list shows only a few, the Calendar can hide classes, and work posted as a page or announcement may have no date at all. Our guide on <Link href="/resources/see-all-canvas-assignments">seeing all your Canvas assignments</Link> walks through every built-in option and what each misses.</p>
      <h2>Due dates in Docket</h2>
      <ul>
        <li><b>Today:</b> what&apos;s due today and what&apos;s missing.</li>
        <li><b>Upcoming:</b> the next days and weeks, grouped by day.</li>
        <li><b>Calendar:</b> a week or month view with every class&apos;s color.</li>
        <li><b>Hours this week:</b> add time estimates and see how heavy the week is before it starts.</li>
      </ul>
      <h2>Spot the crunch early</h2>
      <p>The point of seeing every due date together is to notice the Thursday with three things due before it arrives. Look at the next seven days every Sunday and move work earlier where you can.</p>
      <h2>Set it up</h2>
      <ol>
        <li>Sign up free at docketplanner.me.</li>
        <li>Find your school and connect Canvas.</li>
        <li>Every due date appears, sorted for you.</li>
      </ol>
    </GuidePage>
  );
}
