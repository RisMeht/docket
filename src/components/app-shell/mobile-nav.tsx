"use client";

import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { usePathname, useRouter } from "next/navigation";
import { animate, motion, useMotionValue, useTransform } from "framer-motion";
import { Sun, Mail, CalendarRange, LayoutGrid, Plus } from "@/components/icons";
import { openUi } from "@/lib/ui-bus";
import { NAVIGATE_EVENT } from "@/components/motion/page-transition";
import { warmRoute } from "@/components/ui/intent-link";
import { cn } from "@/lib/utils";
import { useInboxFeed } from "@/lib/inbox-feed";
import { useAssignments } from "@/lib/hooks";
import { dockShouldHide } from "@/lib/dock-scroll";

// The middle slot is the big + (New), an action rather than a tab: the lens
// never rests on it. Classes moved into More.
const ITEMS: { href: string; label: string; icon: typeof Sun; action?: true }[] = [
  { href: "/today", label: "Today", icon: Sun },
  { href: "/calendar", label: "Calendar", icon: CalendarRange },
  { href: "#new", label: "New", icon: Plus, action: true },
  { href: "/inbox", label: "Inbox", icon: Mail },
  { href: "/more", label: "More", icon: LayoutGrid },
];
const isAction = (i: number) => !!ITEMS[i]?.action;

// The lens settles like a drop of liquid: quick, no wobble.
const SETTLE = { type: "spring", duration: 0.42, bounce: 0 } as const;
const GRAB = { type: "spring", duration: 0.3, bounce: 0 } as const;

/**
 * The phone tab bar: a floating liquid-glass capsule with a glass lens that
 * sits behind the current tab. Tap a tab and the lens glides there; press
 * and drag and it follows your finger (swelling a little, like Apple's),
 * then settles on the nearest tab and opens it.
 *
 * Everything that moves is a transform on a motion value, so dragging never
 * re-renders React: only the highlighted tab (a boolean) does.
 */
export function MobileNav() {
  const pathname = usePathname();
  const router = useRouter();
  const trackRef = useRef<HTMLDivElement>(null);
  const itemW = useRef(0);
  const x = useMotionValue(0);
  const grab = useMotionValue(0);
  const scaleX = useTransform(grab, [0, 1], [1, 1.16]);
  const scaleY = useTransform(grab, [0, 1], [1, 1.1]);
  const drag = useRef<{ id: number; startX: number; moved: boolean; over: number } | null>(null);
  const [over, setOver] = useState<number | null>(null);
  const [pending, setPending] = useState<{ idx: number; from: string } | null>(null);
  // New words from teachers show here as a badge (Today no longer lists them).
  const { unreadCount } = useInboxFeed();
  // Today's badge: what's due today or missing (the same count as the app
  // icon's badge in AppRuntime).
  const { assignments } = useAssignments();
  const todayCount = assignments.filter((a) => !a.hidden && (a.status === "missing" || a.status === "overdue" || a.status === "due_today")).length;
  // Reading down a long list, the dock slides away; any scroll up, the top
  // of the page or a new page brings it back.
  // Kept per page, so a new page always starts with the dock showing.
  const [tuckedOn, setTuckedOn] = useState<string | null>(null);
  const tucked = tuckedOn === pathname;
  useEffect(() => {
    const main = document.querySelector("main");
    if (!main) return;
    let last = main.scrollTop;
    let frame = 0;
    const onScroll = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const y = main.scrollTop;
        const next = dockShouldHide(last, y, main.scrollHeight - main.clientHeight);
        if (next !== null) setTuckedOn(next ? pathname : null);
        if (next !== null) last = y;
      });
    };
    main.addEventListener("scroll", onScroll, { passive: true });
    return () => { main.removeEventListener("scroll", onScroll); cancelAnimationFrame(frame); };
  }, [pathname]);

  // No preloading every tab up front (each is a full server render): a tab
  // loads as the finger touches it, below.

  // Grades is the Classes tab's other half, so it keeps Classes lit.
  const path = pathname === "/grades" ? "/courses" : pathname;
  const matched = ITEMS.findIndex((i) => path === i.href || path.startsWith(i.href + "/"));
  // Pages reached from the More screen keep "More" highlighted.
  const routeIdx = matched === -1 ? ITEMS.length - 1 : matched;
  // Optimistic: the lens is already on the tapped tab, and only yields once
  // the route has actually changed.
  const shown = over ?? (pending && pending.from === pathname ? pending.idx : routeIdx);

  // Until the bar is measured, CSS puts the lens under the current tab (its
  // own width per step), so the first frame is right even before scripts
  // run. Measuring hands it to `x` in the same frame.
  const [measured, setMeasured] = useState(false);

  // Measure once the bar is on screen and whenever it resizes (rotation).
  useLayoutEffect(() => {
    const el = trackRef.current;
    if (!el) return;
    const measure = () => {
      itemW.current = el.clientWidth / ITEMS.length;
      if (!drag.current) x.set(shown * itemW.current);
    };
    measure();
    setMeasured(true);
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The lens follows the route (back button, links inside pages) whenever a
  // finger isn't holding it.
  useEffect(() => {
    if (drag.current) return;
    const controls = animate(x, shown * itemW.current, SETTLE);
    return () => controls.stop();
  }, [shown, x]);

  const nearest = (centerX: number) => Math.min(ITEMS.length - 1, Math.max(0, Math.round(centerX / itemW.current - 0.5)));
  const localX = (clientX: number) => clientX - trackRef.current!.getBoundingClientRect().left;

  function go(idx: number) {
    if (isAction(idx)) {
      animate(x, routeIdx * itemW.current, SETTLE);
      openUi("new-task");
      return;
    }
    if (idx !== routeIdx) {
      setPending({ idx, from: pathname });
      window.dispatchEvent(new Event(NAVIGATE_EVENT));
      router.push(ITEMS[idx].href);
      return;
    }
    // The tab you're already on, like iOS: from a page inside it, back to
    // its first page; on its first page, back to the top.
    if (pathname !== ITEMS[idx].href) {
      window.dispatchEvent(new Event(NAVIGATE_EVENT));
      router.push(ITEMS[idx].href);
      return;
    }
    const main = document.querySelector("main");
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    main?.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
  }

  function onPointerDown(e: React.PointerEvent) {
    if (e.button !== 0 || !trackRef.current) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const lx = localX(e.clientX);
    const idx = Math.min(ITEMS.length - 1, Math.max(0, Math.floor(lx / itemW.current)));
    // The + is a plain button: tapping it never grabs the lens.
    if (isAction(idx)) return;
    drag.current = { id: e.pointerId, startX: e.clientX, moved: false, over: idx };
    setOver(idx);
    warmRoute(router, ITEMS[idx].href);
    animate(x, idx * itemW.current, GRAB);
    animate(grab, 1, GRAB);
  }

  function onPointerMove(e: React.PointerEvent) {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    if (!d.moved && Math.abs(e.clientX - d.startX) < 4) return;
    d.moved = true;
    // Follow the finger one-to-one, held inside the bar.
    const max = (ITEMS.length - 1) * itemW.current;
    const left = Math.min(max, Math.max(0, localX(e.clientX) - itemW.current / 2));
    x.stop();
    x.set(left);
    const idx = nearest(left + itemW.current / 2);
    if (idx !== d.over) {
      d.over = idx;
      setOver(idx);
      if (!isAction(idx)) warmRoute(router, ITEMS[idx].href);
    }
  }

  function release(e: React.PointerEvent, cancelled: boolean) {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    animate(grab, 0, SETTLE);
    // Let go over the +: settle back on the current tab, nothing opens.
    const idx = cancelled || isAction(d.over) ? routeIdx : d.over;
    setOver(null);
    // Land exactly on the tab, even if the route (and so `shown`) is
    // unchanged and the effect above won't run.
    animate(x, idx * itemW.current, SETTLE);
    if (!cancelled) go(idx);
  }

  const badge = (href: string) => (href === "/inbox" ? unreadCount : href === "/today" ? todayCount : 0);

  function onKeyDown(e: KeyboardEvent, idx: number) {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      go(idx);
    }
  }

  return (
    // The dock: the tab bar, and beside it the one thing students do most,
    // add a task, where the thumb already is (iOS 26's tab bar accessory).
    <div className="mobile-dock lg:hidden" data-tucked={tucked ? "" : undefined}>
    <nav
      aria-label="Main"
      className="mobile-tabbar select-none"
      style={{ touchAction: "none" }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={(e) => release(e, false)}
      onPointerCancel={(e) => release(e, true)}
      onLostPointerCapture={(e) => drag.current && release(e, true)}
    >
      <div ref={trackRef} className="relative h-full">
        <motion.span
          aria-hidden
          className="tab-lens pointer-events-none absolute inset-y-0 left-0"
          style={{ x, scaleX, scaleY, width: `${100 / ITEMS.length}%`, translate: measured ? undefined : `${routeIdx * 100}% 0` }}
        />
        <div className="relative z-10 flex h-full items-stretch">
          {ITEMS.map((item, i) => {
            const active = i === shown;
            if (item.action) {
              return (
                <div key={item.href} className="flex flex-1 items-center justify-center">
                  <button type="button" onClick={() => go(i)} aria-label="New task" data-tour="new-task" className="dock-plus grid size-12 place-items-center rounded-full bg-accent text-accent-foreground shadow-[0_8px_20px_-8px_var(--accent)] transition-transform active:scale-90">
                    <Plus className="size-[26px]" strokeWidth={2.4} />
                  </button>
                </div>
              );
            }
            return (
              <div
                key={item.href}
                role="link"
                tabIndex={0}
                aria-label={badge(item.href) > 0 ? `${item.label}, ${badge(item.href)} ${item.href === "/inbox" ? "unread" : "due"}` : item.label}
                aria-current={i === routeIdx ? "page" : undefined}
                onKeyDown={(e) => onKeyDown(e, i)}
                className="flex flex-1 flex-col items-center justify-center gap-[3px] text-[11px] font-semibold tracking-[-0.01em] outline-none"
              >
                <span className="relative">
                  <item.icon className={cn("size-[23px] transition-[color,transform] duration-300", active ? "scale-100 text-accent" : "scale-95 text-foreground-subtle")} weight={active ? "bold" : "linear"} />
                  {badge(item.href) > 0 && (
                    <span aria-hidden className="t-num absolute -right-2 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-danger px-1 text-[10px] font-bold leading-none text-white">{badge(item.href) > 9 ? "9+" : badge(item.href)}</span>
                  )}
                </span>
                <span className={cn("transition-colors duration-300", active ? "text-accent" : "text-foreground-subtle")}>{item.label}</span>
              </div>
            );
          })}
        </div>
      </div>
    </nav>
    </div>
  );
}
