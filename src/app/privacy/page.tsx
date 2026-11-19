import type { Metadata } from "next";
import { LegalPage } from "@/components/legal/legal-page";

export const metadata: Metadata = {
  title: "Privacy policy",
  description: "What Docket stores, why, who it's shared with, and how to delete it.",
  alternates: { canonical: "/privacy" },
};

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy policy" updated="November 11, 2026">
      <p>Docket is a free planner for students who use Canvas. It&apos;s run by one student, not a company. This page says plainly what Docket keeps about you and what it does with it.</p>

      <h2>What Docket stores</h2>
      <ul>
        <li>Your account: name, email, and either a password (stored only as a secure hash) or your Google sign-in.</li>
        <li>Your Canvas connection: your school&apos;s Canvas address and an access token, encrypted before it&apos;s saved.</li>
        <li>Your Canvas data, copied so Docket can show it quickly: classes, assignments, due dates, grades and scores, submission status, announcements, discussions, Inbox messages, files lists, pages, modules and class rosters.</li>
        <li>What you make in Docket: tasks, notes, stars, priorities, reminders, themes and settings.</li>
        <li>Basic usage: when you were last active, how much you use Docket, and which pages get opened. Pages are only looked at as totals across everyone, to see what&apos;s working, and page records are deleted after 30 days.</li>
        <li>If you turn on notifications: your browser&apos;s push subscription.</li>
        <li>If you use Rewards: your streak, XP, gems, badges and items, and your first name and look on your league board.</li>
        <li>Security records: a short-lived count of sign-in attempts and AI requests, used only to stop abuse and cleared within two days.</li>
      </ul>

      <h2>What other students can see</h2>
      <p>Only what you choose to share. If you join a Rewards league, people in your league group see your first name and last initial, your weekly XP, and the icon, frame and title you equip. You can leave leagues or turn Rewards off in Settings. A family link or a shared workspace shows only what that page says it shows, and you can revoke it any time.</p>

      <h2>What the person who runs Docket can see</h2>
      <p>Docket is run by one student. To keep it working and help when something breaks, they can see:</p>
      <ul>
        <li>Your name, email, when you joined and when you were last active.</li>
        <li>Whether you&apos;re using Docket right now, and roughly how much you use it (visits and time per day).</li>
        <li>Counts, like how many assignments you turned in or tasks you checked off. Never which ones.</li>
        <li>Whether your Canvas connection is working, and its error if it isn&apos;t.</li>
        <li>Anything you send them on purpose: feedback, bug reports, replies and reviews.</li>
      </ul>
      <p>They can&apos;t see your grades, the names of your assignments or classes, the text of your notes, tasks or messages, or which pages you open. They can&apos;t see your password or Canvas key.</p>

      <h2>Cookies</h2>
      <p>Docket uses one cookie to keep you signed in, plus your browser&apos;s local storage for things like your theme. There are no advertising or tracking cookies.</p>

      <h2>What Docket does with it</h2>
      <p>Only runs Docket for you: showing your work, sending reminders you asked for, and doing what you ask on Canvas (like turning in an assignment or replying to a message). Docket has no ads, never sells your data, and never shares it for marketing.</p>

      <h2>Who else handles it</h2>
      <ul>
        <li>Vercel hosts the app and Neon hosts the database.</li>
        <li>Google processes requests when you use an AI feature (the assistant, Quick Add parsing, summaries or task steps). Paid OpenRouter fallback is disabled by default. If Docket explicitly enables it, OpenRouter may pass the request to a fallback AI model when Google cannot answer. These providers receive the information needed for the request, such as your question and relevant school data. Google&apos;s free API tier may use prompts and responses to improve its products; see <a href="https://ai.google.dev/gemini-api/terms">Google&apos;s API terms</a>. Avoid including sensitive personal information in AI requests.</li>
        <li>Google also handles sign-in or Google Calendar if you connect those services.</li>
        <li>An email provider (Google, Postmark or Resend) sends Docket&apos;s emails: verification, password resets, and reminders you turn on. Opens and clicks are not tracked.</li>
        <li>Your school&apos;s Canvas, which Docket reads from and writes to on your behalf.</li>
      </ul>

      <h2>Your choices</h2>
      <ul>
        <li>You can disconnect Canvas in Settings at any time. Docket then stops reading from it.</li>
        <li>You can set Docket to never change anything on Canvas (Settings, Connections).</li>
        <li>You can delete your account and everything stored with it yourself, any time, in Settings, Account. It happens right away. Backups kept by our database host roll off within 7 days.</li>
        <li>You can ask for a copy of your data, or for something to be corrected, by emailing <a href="mailto:rishaandesigns@gmail.com">rishaandesigns@gmail.com</a> from your account&apos;s email. We answer within 30 days.</li>
        <li>You can turn off each kind of email and notification in Settings.</li>
      </ul>

      <h2>How long it&apos;s kept</h2>
      <p>For as long as you have an account. Copies of your Canvas data are refreshed as you use Docket, and removed when you disconnect Canvas or delete your account.</p>

      <h2>Students under 13</h2>
      <p>Docket is meant for students 13 and older, and doesn&apos;t knowingly collect information from children under 13. If you&apos;re a parent and think a younger child signed up, email us and we&apos;ll delete the account.</p>

      <h2>Security</h2>
      <p>Connections use HTTPS, Canvas tokens are encrypted, passwords are hashed, and sign-in attempts are limited to stop guessing. Changing your password signs out your other devices. No system is perfect; if something ever goes wrong, affected users will be told promptly. To report a security problem, email <a href="mailto:rishaandesigns@gmail.com">rishaandesigns@gmail.com</a>.</p>

      <h2>Questions</h2>
      <p>Email <a href="mailto:rishaandesigns@gmail.com">rishaandesigns@gmail.com</a>. If this policy changes in a way that matters, Docket will say so in the app.</p>
    </LegalPage>
  );
}
