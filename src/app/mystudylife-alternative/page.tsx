import type { Metadata } from "next";
import { GuidePage } from "@/components/marketing/guide-page";
import { pageMeta } from "@/lib/seo";

export const metadata: Metadata = pageMeta({
  title: "A MyStudyLife alternative that fills itself from Canvas",
  description: "Looking for a MyStudyLife, myHomework or Power Planner alternative? Docket is a free student planner that brings in your homework from Canvas, so you never type it in.",
  path: "/mystudylife-alternative",
});

export default function MyStudyLifeAlternativePage() {
  return (
    <GuidePage
      path="/mystudylife-alternative"
      faq={[
        { q: "Do I have to type my homework in?", a: "No. If your school uses Canvas, Docket brings in your classes and assignments for you and keeps them up to date. You can still add your own tasks." },
        { q: "Is Docket free?", a: "Yes. Docket is free for students, with no ads." },
        { q: "What if my school doesn't use Canvas?", a: "Docket is built around Canvas. Without it you can still use the tasks and calendar, but the automatic homework sync needs Canvas." },
        { q: "Does it work on my phone?", a: "Yes. Open docketplanner.me on your phone and add it to your home screen. It opens like an app and can send reminders." },
      ]}
      eyebrow="MyStudyLife alternative"
      title="A student planner you don't have to fill in."
      intro="Planners like MyStudyLife, myHomework and Power Planner are great, but you have to type every assignment in yourself. If your school uses Canvas, Docket does that part for you."
      image="/landing/today-forest.jpg"
      imageAlt="Docket's Today page filled in automatically from Canvas"
    >
      <h2>Why students switch</h2>
      <p>The hardest part of any planner is keeping it filled in. Miss a few days and it stops matching what your teachers actually assigned. Docket reads your assignments straight from Canvas, so new work, moved due dates and grades show up on their own.</p>
      <h2>What you get</h2>
      <ul>
        <li><b>Your week, already filled in:</b> every class&apos;s assignments in one list, soonest first.</li>
        <li><b>Your own tasks too:</b> add study sessions, club deadlines or anything else, and they sit on the same calendar.</li>
        <li><b>Turn work in:</b> files, text, links and recordings go straight to Canvas.</li>
        <li><b>Grades and what-ifs:</b> see every class&apos;s grade and what a score would do to it.</li>
        <li><b>Reminders:</b> a heads-up before things are due.</li>
        <li><b>Make it yours:</b> backgrounds, dark mode, streaks and rewards.</li>
      </ul>
      <h2>Switching takes a minute</h2>
      <ol>
        <li>Sign up free at docketplanner.me.</li>
        <li>Find your school and connect Canvas.</li>
        <li>Your classes and homework appear. Add any of your own tasks you want to keep.</li>
      </ol>
    </GuidePage>
  );
}
