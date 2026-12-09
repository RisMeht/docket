import Link from "next/link";
import type { ReactNode } from "react";
import { FaqAccordion } from "@/components/public/motion";
import { GlassSections, PublicCta, PublicHero, PublicShell, ShotWindow } from "@/components/public/public-page";

/*
 * Pages for what students search for ("Canvas planner", "Canvas
 * assignments in Google Calendar", "Canvas themes"), so Docket shows up
 * when someone looks. Real screenshots, honest copy, one way in.
 */
export const GUIDES = [
  { href: "/canvas-planner", label: "Canvas planner" },
  { href: "/canvas-google-calendar", label: "Canvas + Google Calendar" },
  { href: "/canvas-grade-calculator", label: "Canvas grade calculator" },
  { href: "/canvas-reminders", label: "Canvas reminders" },
  { href: "/canvas-themes", label: "Canvas themes" },
  { href: "/canvas-to-do-list", label: "Canvas to-do list" },
  { href: "/canvas-calendar", label: "Canvas calendar" },
  { href: "/homework-planner", label: "Homework planner" },
  { href: "/mystudylife-alternative", label: "MyStudyLife alternative" },
  { href: "/canvas-student-app-alternative", label: "Canvas Student app alternative" },
  { href: "/canvas-alternative", label: "Canvas alternative" },
  { href: "/student-planner-for-canvas", label: "Student planner for Canvas" },
  { href: "/assignment-tracker", label: "Assignment tracker" },
  { href: "/canvas-due-dates", label: "Canvas due dates" },
];

export type Faq = { q: string; a: string };

export function GuidePage({ path, eyebrow, title, intro, image, imageAlt, faq = [], crumb, children }: { path: string; eyebrow: string; title: string; intro: string; image: string; imageAlt: string; faq?: Faq[]; crumb?: ReactNode; children: ReactNode }) {
  // What Google reads: the app, where this page sits, and its questions.
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "SoftwareApplication", name: "Docket", url: "https://docketplanner.me", applicationCategory: "EducationalApplication", operatingSystem: "Web, iOS, Android, macOS, Windows", offers: { "@type": "Offer", price: "0", priceCurrency: "USD" } },
      { "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "Docket", item: "https://docketplanner.me" }, { "@type": "ListItem", position: 2, name: eyebrow, item: `https://docketplanner.me${path}` }] },
      ...(faq.length ? [{ "@type": "FAQPage", mainEntity: faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) }] : []),
    ],
  };
  return (
    <PublicShell>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <PublicHero eyebrow={eyebrow} title={title} intro={intro} crumb={crumb} />
      <ShotWindow src={image} alt={imageAlt} url={`docketplanner.me${path}`} />
      <GlassSections>{children}</GlassSections>
      {faq.length > 0 && (
        <section className="v2-wrap pub-faq" aria-label="Questions">
          <h2 className="pub-faq-title">Questions</h2>
          <FaqAccordion items={faq} first={null} />
        </section>
      )}
      <PublicCta />
      <nav aria-label="Guides" className="v2-wrap pub-chips mt-14 justify-center">
        {[...GUIDES, { href: "/resources", label: "Guides for students" }].filter((g) => g.href !== path).map((g) => (
          <Link key={g.href} href={g.href} className="glass-lite">{g.label}</Link>
        ))}
      </nav>
    </PublicShell>
  );
}
