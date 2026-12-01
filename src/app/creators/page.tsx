import { GuidePage } from "@/components/marketing/guide-page";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta({
  title: "For creators: try Docket, tell us what you think",
  description: "Make student, study or productivity content? Try Docket, the free Canvas planner made by a student, and share honest feedback. Unpaid and voluntary, with no obligation to post.",
  path: "/creators",
});

const MAIL = "mailto:rishaandesigns@gmail.com?subject=Docket%20creator%20feedback";

export default function CreatorsPage() {
  return (
    <GuidePage
      path="/creators"
      eyebrow="For creators"
      title="Try Docket. Tell us the truth."
      intro="Docket is a free planner for students whose schools use Canvas, built by a high-school student. If you make study, student life or productivity videos, I'd love for you to try it and tell me what you honestly think."
      image="/landing/today-glass.jpg"
      imageAlt="Docket's Today view showing a week of assignments from every class"
      faq={[
        { q: "Is this a paid sponsorship?", a: "No. Docket is built by one student with no marketing budget, so there's no payment, commission or affiliate deal. This is an invitation to try it, nothing more." },
        { q: "Do I have to post about it?", a: "No. Honest feedback is the most useful thing you can give. If you love it and want to share it, great. If you don't, telling me why helps just as much." },
        { q: "I don't use Canvas. Can I still try it?", a: "Docket is built around Canvas, so it's most useful for students whose classes use it. Without Canvas you can still add your own tasks and look around, but you won't see it at its best. Tell me and I'll walk you through it." },
        { q: "If I share it, what should I say?", a: "Whatever you actually think. Please say it's a free app made by a student, and if anyone asked you to try it, say so, so your audience knows how you found it." },
      ]}
    >
      <h2>What Docket does</h2>
      <ul>
        <li>Brings every assignment, due date, grade and teacher announcement from Canvas into one planner.</li>
        <li>Shows the week ahead, what&apos;s missing, and about how many hours of homework are coming.</li>
        <li>Plan tonight and a Focus timer for the evening, and turn-in to Canvas from Docket.</li>
        <li>What-if grades and an estimate of where each grade is heading.</li>
        <li>Optional rewards: streaks, a weekly league with friends, and an avatar you can dress up in the Shop.</li>
      </ul>
      <h2>How to try it (about five minutes)</h2>
      <ol>
        <li>Sign up free at docketplanner.me and connect your school&apos;s Canvas.</li>
        <li>Look at Today: is everything due this week there, and in the right order?</li>
        <li>Open Plan tonight and pick tonight&apos;s work.</li>
        <li>Check Grades and try a what-if score.</li>
        <li>Send me what confused you, what you liked and what&apos;s missing.</li>
      </ol>
      <h2>Filming it</h2>
      <p>Your Canvas data is real student data. Before you record, use your own account only, crop or blur grades you don&apos;t want on screen, and never show a classmate&apos;s name or work.</p>
      <h2>Get in touch</h2>
      <p>Email <a href={MAIL}>rishaandesigns@gmail.com</a> with feedback, questions, or if you&apos;d like a quick walkthrough. There&apos;s no form to fill in and nothing to sign.</p>
    </GuidePage>
  );
}
