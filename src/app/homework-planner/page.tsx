import type { Metadata } from "next";
import { GuidePage } from "@/components/marketing/guide-page";
import { pageMeta } from "@/lib/seo";

export const metadata: Metadata = pageMeta({
  title: "A free homework planner for students",
  description: "Docket is a free homework planner that fills itself in from Canvas: every assignment, due date and grade, plus your own tasks and reminders. No ads.",
  path: "/homework-planner",
});

export default function HomeworkPlannerPage() {
  return (
    <GuidePage
      path="/homework-planner"
      faq={[
        { q: "Is it really free?", a: "Yes. Docket is free for students, with no ads, and your data is never sold." },
        { q: "Does it work for high school and college?", a: "Yes. Any school that uses Canvas works, from high schools to universities." },
        { q: "Do I need to enter my homework?", a: "Not if your school uses Canvas. Docket brings it in for you. You can add your own tasks for anything else." },
        { q: "Will it remind me?", a: "Yes. Docket can send a heads-up before things are due, on your phone or computer." },
      ]}
      eyebrow="Homework planner"
      title="The homework planner that fills itself in."
      intro="Docket is a free planner for students. Connect your school's Canvas and your homework, due dates and grades appear on their own, laid out by day."
      image="/landing/today-phone.jpg"
      imageAlt="Docket's homework planner on a phone"
    >
      <h2>Plan your homework in one place</h2>
      <ul>
        <li><b>Today and this week:</b> what&apos;s due, soonest first, across every class.</li>
        <li><b>Your own tasks:</b> study time, projects, club deadlines, all on the same calendar.</li>
        <li><b>Reminders</b> before things are due.</li>
        <li><b>Turn it in</b> straight to Canvas when you&apos;re done.</li>
        <li><b>Grades:</b> see where you stand and what you need on the final.</li>
        <li><b>Streaks and rewards</b> for staying on top of things.</li>
      </ul>
      <h2>Works everywhere</h2>
      <p>Use Docket on your laptop, Chromebook or phone. On a phone, add it to your home screen and it opens like an app. It even works offline, so you can check what&apos;s due without Wi-Fi.</p>
      <h2>Get started</h2>
      <ol>
        <li>Sign up free at docketplanner.me.</li>
        <li>Find your school and connect Canvas.</li>
        <li>Your planner fills in right away.</li>
      </ol>
    </GuidePage>
  );
}
