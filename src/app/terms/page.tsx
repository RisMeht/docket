import type { Metadata } from "next";
import { LegalPage } from "@/components/legal/legal-page";
import { LEGAL_EMAIL, TERMS_EFFECTIVE } from "@/lib/legal";

export const metadata: Metadata = {
  title: "Terms of Service",
  description: "The rules for using Docket, the free student planner for Canvas: your account, Canvas, AI features, rewards and what happens if something goes wrong.",
  alternates: { canonical: "/terms" },
};

const mail = <a href={`mailto:${LEGAL_EMAIL}`}>{LEGAL_EMAIL}</a>;

export default function TermsPage() {
  return (
    <LegalPage title="Terms of Service" updated={TERMS_EFFECTIVE}>
      <div className="legal-summary">
        <p><strong>The short version.</strong> Docket is a free planner for students, made by a student. Use it for your own schoolwork, be kind, and check Canvas for anything that counts. AI can be wrong. Your work stays yours, and you can delete your account any time.</p>
      </div>

      <p>These terms are an agreement between you and Docket (&quot;Docket&quot;, &quot;we&quot;, &quot;us&quot;), the planner at docketplanner.me and in the Docket apps and browser extension. When you tick the box and choose Agree, or keep using Docket after that, you agree to these terms and to the <a href="/privacy">Privacy Policy</a>. If you don&apos;t agree, please don&apos;t use Docket.</p>

      <h2>1. Who can use Docket</h2>
      <ul>
        <li>You need to be at least 13 years old.</li>
        <li>If you&apos;re under 18, a parent or guardian needs to read these terms and the Privacy Policy with you and agree to them. When you agree, you&apos;re telling us they have.</li>
        <li>If your school has rules about which apps students may use, follow them. Docket is something you choose to use yourself; it isn&apos;t provided by your school.</li>
      </ul>

      <h2>2. What Docket is</h2>
      <p>Docket shows your Canvas classes, assignments and grades in one calm place, and adds planning tools like tasks, a calendar, reminders, notes, flashcards, focus timers, AI help and rewards. It&apos;s free, built and run by a student, and offered as is. Features can change, be paused or be removed, and things can break.</p>

      <h2>3. Docket isn&apos;t Canvas, Google or your school</h2>
      <p>Docket isn&apos;t made by, affiliated with or endorsed by Instructure (the company behind Canvas), Google or your school. Canvas is the official record: due dates, grades and submissions there are what count. Before something important is due, check Canvas, and after you turn something in, check that it shows up there.</p>

      <h2>4. Your account</h2>
      <ul>
        <li>You can sign up with an email and password or with Google. Give your real name and an email you can get to.</li>
        <li>Keep your login to yourself. You&apos;re responsible for what happens in your account. Tell us if you think someone else got in.</li>
        <li>One person per account. Don&apos;t make accounts for other people or pretend to be someone else.</li>
      </ul>

      <h2>5. Connecting Canvas</h2>
      <p>When you connect Canvas, you let Docket use your Canvas access to read your school data and, when you ask, act for you there (for example, turning in an assignment or replying to a message). Only connect a Canvas account that&apos;s yours, and follow your school&apos;s rules for it. You can stop Docket from changing anything on Canvas in Settings, and you can disconnect Canvas at any time.</p>

      <h2>6. Using Docket fairly</h2>
      <p>Please don&apos;t use Docket to:</p>
      <ul>
        <li>Cheat or break your school&apos;s academic honesty rules.</li>
        <li>Bully, harass, threaten or embarrass anyone, or share anything you wouldn&apos;t say in class.</li>
        <li>Post anything illegal, hateful, sexual, violent, or someone else&apos;s private information.</li>
        <li>Break into accounts, get around limits, scrape the service, send spam, or overload Docket.</li>
        <li>Copy, resell or rebuild Docket, or use it to train other AI systems.</li>
      </ul>

      <h2>7. Friends, leagues and shared spaces</h2>
      <p>Some parts of Docket let you see or share things with other students, like leagues, invites, shared workspaces and family links. Only share what you&apos;re happy for others to see. We can review anything that&apos;s reported to us and remove content or limit an account that breaks these terms.</p>

      <h2>8. AI features</h2>
      <ul>
        <li>Docket&apos;s assistant, summaries, notecards, Quick Add and task steps use AI. AI can be wrong, miss things or make things up. Check what it says before you rely on it.</li>
        <li>Follow your teachers&apos; rules on using AI for schoolwork. Use it to plan and study, not to hand in work that isn&apos;t yours.</li>
        <li>What you send to an AI feature is processed by an outside AI provider, as the <a href="/privacy">Privacy Policy</a> explains. Don&apos;t put sensitive personal information in AI requests.</li>
        <li>AI features have daily limits so they stay free for everyone, and they can be busy or paused.</li>
      </ul>

      <h2>9. Email and notifications</h2>
      <p>We send emails you need to use your account, like verifying your email and resetting your password. Other emails and notifications, like reminders, a morning heads-up or a weekly recap, are optional and can be turned off in Settings. We don&apos;t send marketing emails on behalf of anyone else.</p>

      <h2>10. Rewards</h2>
      <p>XP, gems, streaks, badges, leagues and shop items are just for fun. They have no cash value, can&apos;t be bought or sold for money, and may be rebalanced, limited each day, or reset. Faking activity to earn them can get them removed.</p>

      <h2>11. Your content</h2>
      <p>Tasks, notes, flashcards and anything else you write in Docket stay yours. You give Docket permission to store, copy and process them only as needed to run Docket for you (for example, to sync them across your devices or to answer an AI request you make). This permission ends when you delete the content or your account, apart from backups that roll off as the Privacy Policy describes.</p>
      <p>If you send us feedback or ideas, we may use them to improve Docket without owing you anything.</p>

      <h2>12. Docket&apos;s own stuff</h2>
      <p>Docket&apos;s name, design, code and artwork belong to Docket or the people who license them to us. You can use Docket as these terms allow, but this doesn&apos;t give you ownership of any of it. Canvas is a trademark of Instructure, and Google is a trademark of Google LLC.</p>

      <h2>13. Ending your account</h2>
      <p>You can stop using Docket and delete your account in Settings at any time. We may suspend or remove an account that breaks these terms, puts other students at risk, or could get Docket in legal trouble. If we stop running Docket, we&apos;ll try to give notice in the app first.</p>

      <h2>14. No promises</h2>
      <p>Docket is free and provided &quot;as is&quot; and &quot;as available&quot;, without warranties of any kind, to the fullest extent the law allows. We don&apos;t promise it will always work, be accurate, or match Canvas exactly.</p>

      <h2>15. Limits on liability</h2>
      <p>To the fullest extent the law allows, Docket and the people who run it aren&apos;t liable for indirect or consequential harm, or for missed assignments, lower grades or lost data from using Docket. If we are found liable for anything, our total liability is limited to US$50. Some places don&apos;t allow these limits, so they may not all apply to you.</p>

      <h2>16. If there&apos;s a disagreement</h2>
      <p>Please email us first at {mail}; most problems can be sorted out that way. These terms are governed by the laws of the State of California, United States, without regard to its conflict of law rules, and any dispute will be handled in the courts located in California, unless the law where you live says otherwise.</p>

      <h2>17. Changes to these terms</h2>
      <p>When these terms or the Privacy Policy change in a way that matters, we&apos;ll update the date at the top and ask you to read and accept the new version in the app before you keep using Docket. Small fixes, like typos, won&apos;t ask again.</p>

      <h2>18. Contact</h2>
      <p>Questions, legal notices or copyright notices: {mail}.</p>
    </LegalPage>
  );
}
