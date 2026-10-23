import type { Metadata } from "next";
import { LegalPage } from "@/components/legal/legal-page";

export const metadata: Metadata = {
  title: "Terms of use",
  description: "The rules for using Docket, the free planner for Canvas.",
  alternates: { canonical: "/terms" },
};

export default function TermsPage() {
  return (
    <LegalPage title="Terms of use" updated="October 22, 2026">
      <p>By using Docket you agree to these terms. They&apos;re short on purpose.</p>

      <h2>The service</h2>
      <p>Docket is a free planner that works with Canvas. It&apos;s built and run by a student and offered as is. It may change, have bugs or go down, and features can be added or removed.</p>

      <h2>Docket isn&apos;t Canvas</h2>
      <p>Docket isn&apos;t affiliated with or endorsed by Instructure or your school. Canvas is still the official record: due dates, grades and submissions there are what count. Before something important is due, check that your submission shows up in Canvas.</p>

      <h2>Your account</h2>
      <ul>
        <li>Keep your login to yourself. You&apos;re responsible for what happens in your account.</li>
        <li>Only connect a Canvas account that&apos;s yours, and follow your school&apos;s rules for using it.</li>
        <li>Don&apos;t use Docket to cheat, harass anyone, break into anything, scrape it, or overload the service.</li>
        <li>You need to be 13 or older to use Docket.</li>
      </ul>

      <h2>AI features</h2>
      <p>AI answers and suggestions can be wrong. Check them, and follow your teachers&apos; rules about using AI for schoolwork. AI features have daily limits so they stay free for everyone, and they can be paused at any time.</p>

      <h2>Rewards</h2>
      <p>XP, gems, streaks, badges and shop items are just for fun. They have no cash value, can&apos;t be bought, sold or traded for money, and may be rebalanced or reset. Gaming them with fake activity can get them removed.</p>

      <h2>Your content</h2>
      <p>Tasks, notes and anything you write stay yours. Docket only uses them to run the app for you, as described in the <a href="/privacy">privacy policy</a>.</p>

      <h2>Ending</h2>
      <p>You can stop using Docket any time and delete your account in Settings. Accounts that break these terms can be suspended or removed.</p>

      <h2>Changes</h2>
      <p>These terms can change as Docket does. If a change matters, Docket will say so in the app before it takes effect. Using Docket after that means you accept the new terms.</p>

      <h2>Liability</h2>
      <p>Docket is free and provided without warranties. To the extent the law allows, it isn&apos;t liable for missed assignments, lost data or other harm from using it.</p>

      <h2>Contact</h2>
      <p><a href="mailto:rishaandesigns@gmail.com">rishaandesigns@gmail.com</a></p>
    </LegalPage>
  );
}
