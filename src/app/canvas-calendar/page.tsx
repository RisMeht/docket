import type { Metadata } from "next";
import { GuidePage } from "@/components/marketing/guide-page";
import { pageMeta } from "@/lib/seo";

export const metadata: Metadata = pageMeta({
  title: "A Canvas calendar that shows your whole week",
  description: "Docket's calendar shows every Canvas due date, your own tasks and your other calendars together, by day, week or month. Free for students.",
  path: "/canvas-calendar",
});

export default function CanvasCalendarPage() {
  return (
    <GuidePage
      path="/canvas-calendar"
      faq={[
        { q: "Does it show all my classes at once?", a: "Yes. Every class's due dates are on one calendar, each in its class color." },
        { q: "Can I see my school schedule or Google Calendar too?", a: "Yes. Connect Google Calendar or add any calendar link, and those events show next to your assignments." },
        { q: "Do my own tasks show up?", a: "Yes. Any task with a due date appears on the calendar, and you can check it off there." },
        { q: "Can I put my Canvas due dates in Google Calendar instead?", a: "Yes. Docket gives you a calendar link you can add to Google, Apple or Outlook Calendar." },
      ]}
      eyebrow="Canvas calendar"
      title="Your whole week, on one calendar."
      intro="Docket puts every Canvas due date, your own tasks and your other calendars in one place, so you can plan the week instead of piecing it together."
      image="/landing/calendar-week.jpg"
      imageAlt="Docket's week calendar with Canvas due dates and tasks"
    >
      <h2>Everything with a date, together</h2>
      <ul>
        <li><b>Canvas due dates</b> from every class, color-coded.</li>
        <li><b>Your own tasks</b> on the day they&apos;re due.</li>
        <li><b>Other calendars:</b> Google Calendar, Outlook or any calendar link, like your school schedule.</li>
        <li><b>Day, week and month</b> views, on your phone or computer.</li>
      </ul>
      <h2>Plan, then do</h2>
      <p>Open any assignment from the calendar to read the instructions and turn it in. Add your own tasks on the days you&apos;ll do them. Check off what&apos;s done and the week clears up as you go.</p>
      <h2>Set it up</h2>
      <ol>
        <li>Sign up free at docketplanner.me.</li>
        <li>Connect your school&apos;s Canvas.</li>
        <li>Optional: connect Google Calendar or add a calendar link in Settings.</li>
      </ol>
    </GuidePage>
  );
}
