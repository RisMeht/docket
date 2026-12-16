import type { Metadata } from "next";
import { LegalPage } from "@/components/legal/legal-page";
import { LEGAL_EMAIL, TERMS_EFFECTIVE } from "@/lib/legal";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "What Docket, the free student planner for Canvas, stores, why, who it's shared with, and how to delete it.",
  alternates: { canonical: "/privacy" },
};

const mail = <a href={`mailto:${LEGAL_EMAIL}`}>{LEGAL_EMAIL}</a>;

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy Policy" updated={TERMS_EFFECTIVE}>
      <div className="legal-summary">
        <p><strong>The short version.</strong> Docket keeps what it needs to show you your schoolwork and nothing more. No ads, no selling your data, no tracking cookies. AI requests go to an AI provider only when you use an AI feature. You can see, download or delete your data any time.</p>
      </div>

      <p>Docket is a free planner for students who use Canvas. It&apos;s run by one student, not a company. This policy explains what Docket keeps about you, why, who else handles it, and the choices you have. It covers docketplanner.me and the Docket apps and browser extension.</p>

      <h2>What Docket stores</h2>
      <ul>
        <li><strong>Your account:</strong> name, email, time zone, and either a password (stored only as a secure hash) or your Google sign-in.</li>
        <li><strong>Your Canvas connection:</strong> your school&apos;s Canvas address and an access key, encrypted before it&apos;s saved.</li>
        <li><strong>Your Canvas data</strong>, copied so Docket can show it quickly: classes, assignments and their descriptions, due dates, grades and scores, submission status, announcements, discussions, Canvas Inbox messages, file lists, pages, modules and class rosters.</li>
        <li><strong>What you make in Docket:</strong> tasks, notes, flashcards, stars, priorities, reminders, themes and settings.</li>
        <li><strong>Your scans:</strong> papers you scan or save to Scans are stored in your Docket account so they sync across your devices. They&apos;re visible only to you, and to whoever you choose to turn them in to (like your teacher, through Canvas). When you delete a scan, it&apos;s deleted from your account and from your other devices the next time Docket syncs on them. When you delete your account, all of your scans are deleted with it.</li>
        <li><strong>Your agreement:</strong> which version of these terms you accepted, and when.</li>
        <li><strong>Basic usage:</strong> when you were last active, roughly how much you use Docket, and which pages get opened. Pages are only looked at as totals across everyone, and page records are deleted after 30 days.</li>
        <li><strong>Notifications:</strong> if you turn them on, your device&apos;s push subscription.</li>
        <li><strong>Rewards:</strong> your streak, XP, gems, badges and items, and your first name and look on your league board.</li>
        <li><strong>Security records:</strong> short-lived counts of sign-in attempts and AI requests, used only to stop abuse and cleared within two days.</li>
      </ul>

      <h2>Signing in with Google</h2>
      <p>If you sign in with Google, Docket receives your name, email address and Google account ID, and uses them only to make and sign in to your account. If you also connect Google Calendar, Docket reads your calendars to show your events next to your schoolwork, and adds events only when you ask it to. You can disconnect Google Calendar in Settings or from your Google account at any time. If you connect Google Tasks, Docket only reads your task lists to show them in Docket; it never changes or deletes anything in Google Tasks. When you disconnect it, Docket stops reading them, and you choose whether the copies in Docket stay or are deleted.</p>
      <p>Docket&apos;s use and transfer of information received from Google APIs follows the <a href="https://developers.google.com/terms/api-services-user-data-policy">Google API Services User Data Policy</a>, including the Limited Use requirements. Google data is never sold, never used for ads, and never used to train AI models.</p>

      <h2>AI features</h2>
      <p>When you use an AI feature (the assistant, summaries, notecards, Quick Add or task steps), Docket sends what that request needs to an AI provider: your question or text, and the school data that helps answer it, like an assignment&apos;s title and description. Nothing is sent to an AI provider unless you use one of these features.</p>
      <p><strong>Assignment files and links.</strong> When you ask for a summary, notecards or help with an assignment, Docket reads that assignment&apos;s material so the answer is based on it: files attached in Canvas (like PDFs, Word documents and slides, opened with your Canvas connection), Canvas pages, public Google Docs and Slides, and web pages linked in the instructions. Files you attach in Ask Docket are read the same way. Docket only does this when you ask, sends the text (and any pictures) to the AI provider for that one request, and doesn&apos;t save the files or their contents: they&apos;re held in memory for at most a few minutes and never written to the database or to logs. Files you attach stay in that chat on your device until you close it or start a new chat. When Docket opens a linked web page, that site sees a visit from Docket&apos;s server, not from you.</p>
      <ul>
        <li>Docket uses Google&apos;s Gemini API. Google&apos;s free API tier may use prompts and responses to improve its products; see <a href="https://ai.google.dev/gemini-api/terms">Google&apos;s API terms</a>.</li>
        <li>A paid fallback through OpenRouter is turned off. If it&apos;s ever turned on, OpenRouter may pass a request to another AI model when Google can&apos;t answer.</li>
        <li>Please don&apos;t put sensitive personal information, like health details or passwords, in AI requests.</li>
      </ul>

      <h2>Email</h2>
      <p>Docket emails you to verify your address and reset your password. Reminders, a morning heads-up, a weekly recap and the family email are optional, and each can be turned off in Settings. Emails are sent through an email provider (Google, Postmark or Resend). Docket doesn&apos;t track whether you open emails or click links.</p>

      <h2>What Docket does with it</h2>
      <p>Only runs Docket for you: showing your work, sending reminders you asked for, answering AI requests you make, keeping your account safe, and doing what you ask on Canvas (like turning in an assignment or replying to a message). Docket has no ads, never sells or rents your data, and never shares it for marketing or advertising.</p>

      <h2>What other students can see</h2>
      <p>Only what you choose to share. If you join a Rewards league, people in your league group see your first name and last initial, your weekly XP, and the icon, frame and title you equip. You can leave leagues or turn Rewards off in Settings. A family link or a shared workspace shows only what that page says it shows, and you can revoke it any time.</p>

      <h2>What the person who runs Docket can see</h2>
      <p>To keep Docket working and help when something breaks, they can see:</p>
      <ul>
        <li>Your name, email, when you joined and when you were last active.</li>
        <li>Whether you&apos;re using Docket right now, and roughly how much you use it.</li>
        <li>Counts, like how many assignments you turned in or tasks you checked off. Never which ones.</li>
        <li>Whether your Canvas connection is working, and its error if it isn&apos;t.</li>
        <li>Anything you send them on purpose: feedback, bug reports, replies and reviews.</li>
      </ul>
      <p>They can&apos;t see your grades, the names of your assignments or classes, the text of your notes, tasks or messages, or which pages you open. They can&apos;t see your password or Canvas key.</p>

      <h2>Who else handles it</h2>
      <p>Docket uses a few services to run. Each gets only what it needs for its job and isn&apos;t allowed to use it for anything else.</p>
      <ul>
        <li>Vercel hosts the app, and Neon hosts the database, in the United States.</li>
        <li>Google, for sign-in, Google Calendar and Google Tasks (if you connect them) and AI features.</li>
        <li>An email provider (Google, Postmark or Resend) for Docket&apos;s emails.</li>
        <li>Your school&apos;s Canvas, which Docket reads from and writes to on your behalf.</li>
      </ul>
      <p>Docket may also share information if the law requires it, or to protect someone&apos;s safety.</p>

      <h2>Students under 18</h2>
      <p>Docket is for students 13 and older. Students under 18 need a parent or guardian to read this policy and the <a href="/terms">Terms of Service</a> with them and agree. Docket doesn&apos;t show ads, doesn&apos;t build profiles for advertising, and doesn&apos;t sell any student&apos;s information. Parents and guardians can ask to see or delete their child&apos;s data by emailing {mail}.</p>
      <p>Docket doesn&apos;t knowingly collect information from children under 13. If you think a child under 13 signed up, email us and we&apos;ll delete the account.</p>
      <p>Docket is something students choose to use themselves. It isn&apos;t provided by schools, and schools don&apos;t get access to students&apos; Docket accounts. If a school would like to use Docket, please get in touch first.</p>

      <h2>Your choices</h2>
      <ul>
        <li>Disconnect Canvas, Google Calendar or Google Tasks in Settings at any time. Docket then stops reading from them.</li>
        <li>Set Docket to never change anything on Canvas (Settings, Your Canvas).</li>
        <li>Turn off each kind of email and notification in Settings.</li>
        <li>Delete your account and everything stored with it yourself, any time, in Settings, Account. It happens right away.</li>
        <li>Ask for a copy of your data, or for something to be corrected, by emailing {mail} from your account&apos;s email. We answer within 30 days.</li>
      </ul>
      <p>Depending on where you live, you may have more rights over your data, like those under California or European law. Email us to use them; we won&apos;t treat you differently for asking.</p>

      <h2>How long it&apos;s kept</h2>
      <p>For as long as you have an account. Copies of your Canvas data are refreshed as you use Docket, and removed when you disconnect Canvas or delete your account. Backups kept by our database host roll off within 7 days of a deletion.</p>

      <h2>Cookies</h2>
      <p>Docket uses one cookie to keep you signed in, one that remembers whether you use light or dark, and a few short-lived ones during sign-in, plus your browser&apos;s local storage for things like your theme. There are no advertising or tracking cookies.</p>

      <h2>Security</h2>
      <p>Connections use HTTPS, Canvas keys are encrypted, passwords are hashed, and sign-in attempts are limited to stop guessing. Changing your password signs out your other devices. No system is perfect; if something ever goes wrong, affected users will be told promptly. To report a security problem, email {mail}.</p>

      <h2>Changes</h2>
      <p>When this policy changes in a way that matters, we&apos;ll update the date at the top and ask you to read and accept the new version in the app before you keep using Docket.</p>

      <h2>Questions</h2>
      <p>Email {mail}.</p>
    </LegalPage>
  );
}
