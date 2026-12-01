import type { Metadata } from "next";
import { GuidePage } from "@/components/marketing/guide-page";
import { pageMeta } from "@/lib/seo";

export const metadata: Metadata = pageMeta({
  title: "Canvas assignments in Google Calendar",
  description: "Put every Canvas due date in Google Calendar (or Apple or Outlook) automatically, and see your other calendars in Docket next to your assignments.",
  path: "/canvas-google-calendar",
});

export default function CanvasGoogleCalendarPage() {
  return (
    <GuidePage
      path="/canvas-google-calendar"
      faq={[
        { q: "Does it update when a due date changes?", a: "Yes. Google Calendar checks the link regularly, so new and moved due dates show up on their own." },
        { q: "Does it work with Apple Calendar and Outlook?", a: "Yes. Any calendar app that can subscribe to a calendar link works." },
        { q: "Can I see my Google Calendar inside Docket?", a: "Yes. Connect Google Calendar or add any calendar link in Settings and it shows next to your assignments." },
      ]}
      eyebrow="Canvas + Google Calendar"
      title="Your Canvas due dates, in Google Calendar."
      intro="Docket keeps a calendar of every Canvas assignment that you can add to Google Calendar, Apple Calendar or Outlook once. New and moved due dates show up on their own."
      image="/landing/calendar-week.jpg"
      imageAlt="Docket's calendar week with assignments, classes and events"
    >
      <h2>Two ways round</h2>
      <ul>
        <li><b>Canvas into your calendar:</b> in Docket, open Settings, copy your calendar link and add it to Google Calendar (Other calendars, From URL). Every due date shows up there and keeps itself up to date.</li>
        <li><b>Your calendars into Docket:</b> link Google Calendar or any calendar feed (sports, clubs, a school calendar) and see it in Docket next to your assignments and tasks.</li>
      </ul>
      <h2>Why not just use Canvas&apos;s calendar?</h2>
      <p>Canvas shows one class at a time and doesn&apos;t mix in the rest of your life. Docket shows assignments, your own tasks and your other calendars on one week, so you can see when you actually have time.</p>
      <h2>Set it up in a minute</h2>
      <ol>
        <li>Sign up free and connect your school&apos;s Canvas.</li>
        <li>In Settings, copy your calendar link.</li>
        <li>In Google Calendar, add it under Other calendars, From URL.</li>
      </ol>
    </GuidePage>
  );
}
