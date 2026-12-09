"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, LayoutGroup, motion } from "framer-motion";
import { ChevronDown } from "@/components/icons";
import { DocketMark } from "@/components/logo";
import { cn } from "@/lib/utils";

/*
 * The small client pieces every public page shares: the nav, scroll-in
 * reveals and the glass FAQ accordion. Motion is transform and opacity only
 * (framer's layout animation moves the cards with transforms), and the CSS
 * turns it off for reduced motion.
 */

/** Parts of a section rise in, one after another, the first time it's seen.
 * Without script everything simply shows. */
export function useSeen<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || seen) return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setSeen(true); io.disconnect(); } }, { rootMargin: "0px 0px -12% 0px", threshold: 0.12 });
    io.observe(el);
    return () => io.disconnect();
  }, [seen]);
  return { ref, seen };
}

export function Reveal({ children, className, as: Tag = "div", id }: { children: ReactNode; className?: string; as?: "div" | "section" | "header" | "article" | "aside" | "ul"; id?: string }) {
  const { ref, seen } = useSeen<HTMLElement>();
  return <Tag ref={ref as React.Ref<never>} id={id} className={cn("v2-reveal", className)} data-seen={seen ? "" : undefined}>{children}</Tag>;
}

export function PublicNav({ links }: { links?: { href: string; label: string }[] }) {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  const items = links ?? [
    { href: "/#how", label: "How it works" },
    { href: "/#features", label: "Features" },
    { href: "/faq", label: "FAQ" },
    { href: "/resources", label: "Guides" },
  ];
  return (
    <header className="v2-nav" data-scrolled={scrolled ? "" : undefined}>
      <div className="v2-wrap v2-nav-in">
        <Link href="/" className="v2-brand" aria-label="Docket home"><DocketMark size={26} /> Docket</Link>
        <nav className="v2-nav-links" aria-label="Main">
          {items.map((l) => l.href.startsWith("/#") || l.href.startsWith("#") ? <a key={l.href} href={l.href}>{l.label}</a> : <Link key={l.href} href={l.href}>{l.label}</Link>)}
        </nav>
        <div className="v2-nav-end">
          <Link href="/login" className="v2-nav-login">Log in</Link>
          <Link href="/signup" data-track="get_docket_clicked" data-track-placement="nav" className="glass-tint v2-btn v2-btn-sm">Get Docket free</Link>
        </div>
      </div>
    </header>
  );
}

const SPRING = { type: "spring", stiffness: 420, damping: 38, mass: 0.9 } as const;

function QA({ q, a, open, onToggle, level }: { q: string; a: ReactNode; open: boolean; onToggle: () => void; level: 2 | 3 }) {
  const id = useId();
  const H = level === 2 ? motion.h2 : motion.h3;
  return (
    <motion.div layout transition={SPRING} className="v2-qa glass" data-open={open ? "" : undefined} style={{ borderRadius: 22 }}>
      <H layout="position" transition={SPRING}>
        <button type="button" id={`${id}-q`} aria-expanded={open} aria-controls={`${id}-a`} onClick={onToggle}>
          <span>{q}</span>
          <span className="v2-chev" aria-hidden><ChevronDown className="size-4" weight="bold" /></span>
        </button>
      </H>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div key="a" id={`${id}-a`} role="region" aria-labelledby={`${id}-q`} className="v2-qa-a"
            initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0, transition: { ...SPRING, delay: 0.04 } }} exit={{ opacity: 0, y: -4, transition: { duration: 0.12 } }}>
            <p>{a}</p>
          </motion.div>
        )}
      </AnimatePresence>
      {/* Closed answers stay in the page for search engines and find-in-page. */}
      {!open && <div id={`${id}-a`} hidden><p>{a}</p></div>}
    </motion.div>
  );
}

/** One open at a time; a spring moves the cards below, the answer fades in. */
export function FaqAccordion({ items, first = 0, level = 3 }: { items: { q: string; a: ReactNode }[]; first?: number | null; level?: 2 | 3 }) {
  const [open, setOpen] = useState<number | null>(first);
  return (
    <LayoutGroup>
      <div className="v2-faq-list">
        {items.map((f, i) => <QA key={f.q} q={f.q} a={f.a} level={level} open={open === i} onToggle={() => setOpen(open === i ? null : i)} />)}
      </div>
    </LayoutGroup>
  );
}
