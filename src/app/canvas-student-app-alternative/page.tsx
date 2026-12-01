import type { Metadata } from "next";
import { GuidePage } from "@/components/marketing/guide-page";
import { pageMeta } from "@/lib/seo";

export const metadata: Metadata = pageMeta({
  title: "A Canvas Student app alternative built around your week",
  description: "Want more than the Canvas Student app? Docket shows every class's work in one week, with turn-in, what-if grades, reminders and your own tasks. Free, on any device.",
  path: "/canvas-student-app-alternative",
});

export default function CanvasStudentAppAlternativePage() {
  return (
    <GuidePage
      path="/canvas-student-app-alternative"
      faq={[
        { q: "Does Docket replace Canvas?", a: "No. Your school still uses Canvas, and Docket reads from it. Docket is a different way to see and do your work, built around your week instead of each class." },
        { q: "Can I still turn things in?", a: "Yes. Files, text, links and recordings go straight to Canvas, the same as turning them in there." },
        { q: "Is there a phone app?", a: "Docket works in your phone's browser. Add it to your home screen and it opens like an app, with notifications." },
        { q: "Is Docket made by Instructure?", a: "No. A student made Docket. It isn't affiliated with Instructure, the company behind Canvas." },
      ]}
      eyebrow="Canvas Student app alternative"
      title="Canvas, organized around your week."
      intro="The Canvas Student app is organized by class. Docket is organized by what's due, so you open it and see your whole week across every class."
      image="/landing/today-glass.jpg"
      imageAlt="Docket showing a week of work from every Canvas class"
    >
      <h2>What&apos;s different</h2>
      <ul>
        <li><b>One week, every class:</b> no clicking into each course to find what&apos;s due.</li>
        <li><b>Turn in from anywhere:</b> open an assignment from your list or calendar and submit it.</li>
        <li><b>What-if grades:</b> try scores and see what they&apos;d do to your grade, using your class&apos;s real weights.</li>
        <li><b>One inbox:</b> announcements, teacher messages and comments on your work together.</li>
        <li><b>Your own tasks and calendars</b> next to your assignments.</li>
        <li><b>Looks the way you like:</b> backgrounds, dark mode, streaks and rewards.</li>
      </ul>
      <h2>Use both</h2>
      <p>You don&apos;t have to give anything up. Keep the Canvas app for what you like about it, and use Docket to plan your week. Anything you do in one shows up in the other.</p>
      <h2>Set it up</h2>
      <ol>
        <li>Sign up free at docketplanner.me.</li>
        <li>Find your school and connect Canvas.</li>
        <li>On your phone, add Docket to your home screen.</li>
      </ol>
    </GuidePage>
  );
}
