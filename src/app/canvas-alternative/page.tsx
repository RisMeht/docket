import type { Metadata } from "next";
import Link from "next/link";
import { GuidePage } from "@/components/marketing/guide-page";
import { pageMeta } from "@/lib/seo";

export const metadata: Metadata = pageMeta({
  title: "A Canvas alternative for students (that still works with Canvas)",
  description: "Your school picks Canvas, but you pick how you see it. Docket is a free, simpler way to use Canvas: every class's work in one list, calendar and grade view.",
  path: "/canvas-alternative",
});

export default function CanvasAlternativePage() {
  return (
    <GuidePage
      path="/canvas-alternative"
      faq={[
        { q: "Can I stop using Canvas completely?", a: "Not really, because your teachers post work and grades in Canvas. Docket reads from Canvas and gives you a simpler place to see and do that work, so you rarely need to open Canvas itself." },
        { q: "Will my teachers know I use Docket?", a: "No. Docket connects with your own Canvas account. Anything you turn in through Docket arrives in Canvas exactly as if you used Canvas." },
        { q: "Does it work with my school?", a: "Docket works with any school that uses Canvas. You find your school, sign in to Canvas, and your classes come in." },
        { q: "What does it cost?", a: "Nothing. Docket is free for students, with no ads, and your data is never sold." },
      ]}
      eyebrow="Canvas alternative"
      title="A simpler way to use Canvas."
      intro="You can't choose your school's learning system, but you can choose how you see it. Docket turns Canvas into one calm planner: what's due, what's missing and what to do tonight."
      image="/landing/today-glass.jpg"
      imageAlt="Docket's Today page with Canvas work from every class in one list"
    >
      <h2>Why students look for a Canvas alternative</h2>
      <p>Canvas is built around courses, because that&apos;s how teachers work. Students take six or seven of them at once, so the same question (what do I have to do?) means clicking through every class, the To Do list, the Calendar and the Inbox. Small assignments slip through, and a Missing grade is often the first sign.</p>
      <h2>What Docket changes</h2>
      <ul>
        <li><b>One list for every class,</b> sorted by when it&apos;s due, with missing work at the top.</li>
        <li><b>A calendar for the week and month</b> that can sync with Google Calendar.</li>
        <li><b>Grades in one place,</b> with what-if scores using your class&apos;s real weights.</li>
        <li><b>Turn work in</b> to Canvas from Docket: files, text and links.</li>
        <li><b>Your own tasks</b> next to Canvas work, with reminders and a focus timer.</li>
      </ul>
      <h2>What stays the same</h2>
      <p>Your teachers keep using Canvas. Your grades, submissions and messages stay in Canvas. Docket is a different window onto the same work, and you can open Canvas any time.</p>
      <h2>Other options, honestly</h2>
      <p>If you only want due dates in your calendar, the free Canvas calendar feed may be enough. If you like typing everything in yourself, a paper planner or a general app like Notion works. Docket is for students who want Canvas work filled in automatically. Our guide to <Link href="/resources/free-homework-planners">free homework planners</Link> compares them.</p>
      <h2>Set it up in a minute</h2>
      <ol>
        <li>Sign up free at docketplanner.me.</li>
        <li>Find your school, then connect with one click: Canvas opens, you tap Allow, and you&apos;re back.</li>
        <li>Every class&apos;s work shows up in your Today list.</li>
      </ol>
    </GuidePage>
  );
}
