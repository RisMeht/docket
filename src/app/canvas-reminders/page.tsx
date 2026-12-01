import type { Metadata } from "next";
import { GuidePage } from "@/components/marketing/guide-page";
import { pageMeta } from "@/lib/seo";

export const metadata: Metadata = pageMeta({
  title: "Canvas assignment reminders on your phone",
  description: "Get a heads-up before Canvas assignments are due, plus new grades, announcements and teacher messages, as notifications on your phone or computer. Free.",
  path: "/canvas-reminders",
});

export default function CanvasRemindersPage() {
  return (
    <GuidePage
      path="/canvas-reminders"
      eyebrow="Canvas reminders"
      title="Never miss a Canvas due date."
      intro="Docket sends a heads-up before your Canvas work is due, and tells you when grades, announcements and teacher messages come in, on your phone or your computer."
      image="/landing/today-phone.jpg"
      imageAlt="Docket on a phone showing what's due today"
      faq={[
        { q: "Do I need to install an app?", a: "No. Docket works in your browser. On a phone, add it to your home screen to get notifications like an app." },
        { q: "Can I choose what I'm reminded about?", a: "Yes. Turn each kind of notification on or off in Settings, and set your own reminder on any assignment." },
        { q: "Does it work for every class?", a: "Yes. Docket pulls in work from every Canvas class you're in." },
      ]}
    >
      <h2>What Docket tells you</h2>
      <ul>
        <li><b>Due soon:</b> a heads-up a few hours before something is due.</li>
        <li><b>Your morning:</b> what&apos;s due today, first thing.</li>
        <li><b>New grades:</b> as soon as a teacher posts one.</li>
        <li><b>Announcements and messages:</b> from your teachers, the moment they arrive.</li>
        <li><b>Your own reminders:</b> on any assignment or task, for whenever you want.</li>
      </ul>
      <h2>Set it up</h2>
      <ol>
        <li>Sign up free and connect your school&apos;s Canvas.</li>
        <li>On Today, press Turn on to allow notifications.</li>
        <li>On iPhone, add Docket to your home screen first (Share, then Add to Home Screen).</li>
      </ol>
    </GuidePage>
  );
}
