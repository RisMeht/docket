import Image from "next/image";
import Link from "next/link";
import { Children, cloneElement, Fragment, isValidElement, type ReactElement, type ReactNode } from "react";
import { ArrowRight, Bell, BookOpen, CalendarDays, Check, GraduationCap, Inbox, ShieldCheck, Smartphone, Sparkle } from "@/components/icons";
import { DocketMark, DocketWordmark } from "@/components/logo";
import { NeutralThemeScope } from "@/components/theme-provider";
import { LandingMotionControl, LandingMotionProvider } from "@/components/landing/landing-motion";
import { MarketingAnalytics } from "@/components/marketing/marketing-analytics";
import { TestSiteBadge } from "@/components/test-site-badge";
import { PublicNav, Reveal } from "@/components/public/motion";
import { CHROME_EXTENSION_URL } from "@/lib/seo";
import { cn } from "@/lib/utils";
import "@/components/landing/v2/landing-v2.css";
import "@/components/public/public.css";

/*
 * The one template every public page outside "/" uses: the landing's nav and
 * footer, a sky hero with a serif italic accent word, the page's own copy in
 * glass cards that rise in as they're reached, and a closing call to action.
 * Each page keeps its own text, headings, URL and metadata; this only
 * changes how they're laid out.
 */

const r = (i: number) => ({ "--r": i }) as React.CSSProperties;

export const FOOTER_LINKS: { href: string; label: string; external?: boolean }[] = [
  { href: "/#features", label: "Features" },
  { href: "/#how", label: "How it works" },
  { href: "/faq", label: "FAQ" },
  { href: "/signup", label: "Sign up" },
  { href: "/login", label: "Log in" },
  { href: "/privacy", label: "Privacy Policy" },
  { href: "/terms", label: "Terms of Service" },
  { href: "/canvas-planner", label: "Canvas planner" },
  { href: "/canvas-google-calendar", label: "Canvas + Google Calendar" },
  { href: "/canvas-grade-calculator", label: "Grade calculator" },
  { href: "/canvas-reminders", label: "Canvas reminders" },
  { href: "/canvas-themes", label: "Canvas themes" },
  { href: "/canvas-to-do-list", label: "Canvas to-do list" },
  { href: "/canvas-calendar", label: "Canvas calendar" },
  { href: "/canvas-connect", label: "Connect Canvas" },
  { href: "/homework-planner", label: "Homework planner" },
  { href: "/mystudylife-alternative", label: "MyStudyLife alternative" },
  { href: "/canvas-student-app-alternative", label: "Canvas Student app alternative" },
  { href: "/canvas-alternative", label: "Canvas alternative" },
  { href: "/student-planner-for-canvas", label: "Student planner for Canvas" },
  { href: "/assignment-tracker", label: "Assignment tracker" },
  { href: "/canvas-due-dates", label: "Canvas due dates" },
  { href: "/resources", label: "Guides for students" },
  { href: "/creators", label: "For creators" },
  { href: "/chrome-extension", label: "Chrome extension" },
];

/** The footer on every public page, "/" included. */
export function SiteFooter({ hashLinks = false }: { hashLinks?: boolean }) {
  return (
    <footer className="v2-footer">
      <div className="v2-wrap">
        <div className="v2-footer-top">
          <div>
            <DocketWordmark size={24} />
            <p className="mt-3 max-w-[18rem] text-[14.5px] leading-relaxed text-[#485264]">A planner for Canvas, made by a student. Free.</p>
            <a href={CHROME_EXTENSION_URL} data-track="extension_install_clicked" data-track-placement="footer" className="mt-4 inline-flex text-[14px] font-medium text-[var(--v2-blue)] underline-offset-4 hover:underline">Get the Chrome extension</a>
          </div>
          <nav aria-label="Footer">
            {FOOTER_LINKS.map((l) => {
              const href = hashLinks && l.href.startsWith("/#") ? l.href.slice(1) : l.href;
              return href.includes("#") ? <a key={l.href} href={href}>{l.label}</a> : <Link key={l.href} href={href}>{l.label}</Link>;
            })}
          </nav>
        </div>
        <div className="v2-footer-fine">
          <span>Docket isn&apos;t affiliated with or endorsed by Instructure, Inc.</span>
          <span>Featured on <a href="https://startupfa.me">Startup Fame</a> · <a href="https://twelve.tools">Twelve Tools</a> · <a href="https://www.uneed.best">Uneed</a></span>
          <span>Sky photos by <a href="https://unsplash.com/photos/white-clouds-during-daytime-FIKD9t5_5zQ">Dominik Schröder</a> and <a href="https://unsplash.com/photos/white-clouds-and-blue-sky-during-daytime-EBXt5Y6o3bE">Rivan Riyadi</a> on Unsplash</span>
          <LandingMotionControl />
        </div>
        <span className="v2-wordmark" aria-hidden>docket</span>
      </div>
    </footer>
  );
}

export function PublicShell({ children, analytics = true, className }: { children: ReactNode; analytics?: boolean; className?: string }) {
  return (
    <LandingMotionProvider>
      <NeutralThemeScope />
      <TestSiteBadge />
      {analytics && <MarketingAnalytics view="landing_page_view" />}
      <div className={cn("lv2 pub", className)}>
        <PublicNav />
        <main>{children}</main>
        <SiteFooter />
      </div>
    </LandingMotionProvider>
  );
}

/** The heading, word for word, with one word set in the serif italic: the
 * one named by `accent`, or the last word. */
export function AccentTitle({ text, accent }: { text: string; accent?: string }) {
  const at = accent ? text.lastIndexOf(accent) : -1;
  if (at >= 0) return <>{text.slice(0, at)}<em>{accent}</em>{text.slice(at + accent!.length)}</>;
  const m = text.match(/^(.*?)([\p{L}\p{N}'’+-]+)([^\p{L}\p{N}]*)$/u);
  if (!m) return <>{text}</>;
  return <>{m[1]}<em>{m[2]}</em>{m[3]}</>;
}

export function PublicHero({ eyebrow, title, accent, intro, crumb, actions = true, compact, children }: {
  eyebrow?: ReactNode; title: string; accent?: string; intro?: ReactNode; crumb?: ReactNode; actions?: boolean; compact?: boolean; children?: ReactNode;
}) {
  return (
    <section className={cn("pub-hero", compact && "is-compact")}>
      <div className="pub-sky" aria-hidden>
        <Image src="/landing/v2-sky.webp" alt="" fill priority fetchPriority="high" sizes="100vw" className="pub-sky-img" />
      </div>
      <div className="v2-wrap pub-hero-in">
        {crumb && <div className="pub-crumb v2-in" style={r(0)}>{crumb}</div>}
        {eyebrow && <p className="pub-eyebrow glass-lite v2-in" style={r(0)}>{eyebrow}</p>}
        <h1 className="pub-h1 v2-in" style={r(1)}><AccentTitle text={title} accent={accent} /></h1>
        {intro && <p className="v2-lede pub-lede v2-in" style={r(2)}>{intro}</p>}
        {actions && (
          <div className="v2-actions v2-in" style={r(3)}>
            <Link href="/signup" data-track="get_docket_clicked" data-track-placement="guide_hero" className="glass-tint v2-btn">Get Docket free <ArrowRight className="size-4" /></Link>
            <Link href="/" className="glass-control v2-btn v2-btn-quiet">See how it works</Link>
          </div>
        )}
        {children}
      </div>
    </section>
  );
}

/** A real screenshot in the landing's glass window. */
export function ShotWindow({ src, alt, url = "docketplanner.me" }: { src: string; alt: string; url?: string }) {
  return (
    <div className="v2-wrap pub-shot">
      <Reveal className="v2-window glass">
        <div className="v2-window-bar" aria-hidden><i /><i /><i /><span>{url}</span></div>
        <div className="pub-shot-img" style={r(0)}>
          <Image src={src} alt={alt} fill sizes="(max-width: 1100px) 94vw, 1040px" className="object-cover object-top" priority />
        </div>
      </Reveal>
    </div>
  );
}

/* Glass section cards -------------------------------------------------------- */

const flatten = (children: ReactNode): ReactNode[] =>
  Children.toArray(children).flatMap((c) => (isValidElement(c) && c.type === Fragment ? flatten((c as ReactElement<{ children?: ReactNode }>).props.children) : [c]));

export function textOf(node: ReactNode): string {
  if (node == null || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textOf).join("");
  if (isValidElement(node)) return textOf((node as ReactElement<{ children?: ReactNode }>).props.children);
  return "";
}

export const slugOf = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);

const ICONS: [RegExp, typeof Check][] = [
  [/grade|calculat|score|gpa/i, GraduationCap],
  [/remind|notif|alert/i, Bell],
  [/calendar|google|week|due|schedule|semester|finals/i, CalendarDays],
  [/safe|privacy|data|secur|permission|film/i, ShieldCheck],
  [/phone|mobile|iphone|android/i, Smartphone],
  [/set ?up|how to|step|try|start|install/i, Sparkle],
  [/question|contact|touch|email|teacher|message/i, Inbox],
  [/canvas|school|class|what docket/i, BookOpen],
];
const iconFor = (title: string) => ICONS.find(([re]) => re.test(title))?.[1] ?? Check;

interface Group { head: ReactElement | null; body: ReactNode[] }

function groupByH2(children: ReactNode): Group[] {
  const groups: Group[] = [];
  for (const c of flatten(children)) {
    if (isValidElement(c) && c.type === "h2") groups.push({ head: c, body: [] });
    else {
      if (!groups.length) groups.push({ head: null, body: [] });
      groups[groups.length - 1].body.push(c);
    }
  }
  return groups;
}

/** A page's copy, split at each h2 into its own glass card. */
export function GlassSections({ children, className }: { children: ReactNode; className?: string }) {
  const groups = groupByH2(children);
  return (
    <div className={cn("v2-wrap pub-sections", className)}>
      {groups.map((g, i) => {
        const title = g.head ? textOf(g.head) : "";
        const Icon = iconFor(title);
        return (
          <Reveal as="section" key={i} className={cn("pub-card glass", !g.head && "is-lead")}>
            {g.head && (
              <div className="pub-card-head" style={r(0)}>
                <span className="pub-icon" aria-hidden><Icon className="size-[18px]" weight="duotone" /></span>
                {cloneElement(g.head as ReactElement<{ id?: string }>, { id: slugOf(title) })}
              </div>
            )}
            <div className="pub-prose" style={r(1)}>{g.body}</div>
          </Reveal>
        );
      })}
    </div>
  );
}

export function PublicCta({ title = "Free for every student on Canvas.", text = "Connect your school's Canvas in about a minute. No ads, and your data is never sold.", placement = "guide_close", track = "get_docket_clicked" }: { title?: string; text?: string; placement?: string; track?: string }) {
  return (
    <section className="pub-close">
      <div className="v2-close-sky" aria-hidden>
        <Image src="/landing/v2-sky-blue.webp" alt="" fill sizes="100vw" className="object-cover" />
      </div>
      <Reveal className="v2-wrap">
        <div className="v2-close-card glass">
          <DocketMark size={44} className="mx-auto" />
          <p className="pub-close-title" style={r(0)}><AccentTitle text={title} /></p>
          <p className="v2-sub mx-auto" style={r(1)}>{text}</p>
          <div className="mt-7 flex justify-center" style={r(2)}>
            <Link href="/signup" data-track={track} data-track-placement={placement} className="glass-tint v2-btn">Get Docket free <ArrowRight className="size-4" /></Link>
          </div>
        </div>
      </Reveal>
    </section>
  );
}
