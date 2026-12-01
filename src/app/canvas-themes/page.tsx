import type { Metadata } from "next";
import { GuidePage } from "@/components/marketing/guide-page";
import { pageMeta } from "@/lib/seo";

export const metadata: Metadata = pageMeta({
  title: "Canvas themes, dark mode and backgrounds",
  description: "Make Canvas look like yours: Docket shows your Canvas classes and assignments with dark mode, painted backgrounds, glass and your own colors. Free.",
  path: "/canvas-themes",
});

export default function CanvasThemesPage() {
  return (
    <GuidePage
      path="/canvas-themes"
      faq={[
        { q: "Does Docket have dark mode?", a: "Yes, and painted backgrounds, glass panels and your own accent color too." },
        { q: "Will my theme show on my other devices?", a: "Yes. Your look is saved to your account and comes back on any browser you sign in on." },
      ]}
      eyebrow="Canvas themes"
      title="Canvas, but it looks like yours."
      intro="Docket shows your Canvas classes and assignments with dark mode, painted backgrounds, frosted glass and your own accent color. Pick a look once and it follows you to every device."
      image="/landing/today-forest.jpg"
      imageAlt="Docket with a painted forest background and glass panels"
    >
      <h2>Make it yours</h2>
      <ul>
        <li><b>Backgrounds:</b> painted scenes, from calm paper to a forest or moonrise, or your own picture.</li>
        <li><b>Dark mode:</b> easy on your eyes at night.</li>
        <li><b>Glass and color:</b> choose how see-through the panels are and the accent color across the app.</li>
        <li><b>Rewards:</b> finish work to earn gems and unlock more looks, icons and frames.</li>
      </ul>
      <h2>Is it really my Canvas?</h2>
      <p>Yes. Docket connects to your school&apos;s Canvas and shows your real classes, assignments and grades. You can turn things in from Docket too.</p>
      <h2>Share your setup</h2>
      <p>Docket can make a picture of your week to post anywhere, with your invite link on it. Friends who join with it get you both gems.</p>
    </GuidePage>
  );
}
