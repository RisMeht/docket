"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Sun, Mail, CalendarRange, BookOpen, LayoutGrid } from "@/components/icons";
import { cn } from "@/lib/utils";

const ITEMS = [
  { href: "/today", label: "Today", icon: Sun },
  { href: "/calendar", label: "Calendar", icon: CalendarRange },
  { href: "/inbox", label: "Inbox", icon: Mail },
  { href: "/courses", label: "Classes", icon: BookOpen },
  { href: "/more", label: "More", icon: LayoutGrid },
];

export function MobileNav() {
  const pathname = usePathname();
  const router = useRouter();
  const trackRef = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<number | null>(null);
  const [pending, setPending] = useState<{ idx: number; from: string } | null>(null);

  useEffect(() => {
    ITEMS.forEach((i) => router.prefetch(i.href));
  }, [router]);

  const matched = ITEMS.findIndex((i) => pathname === i.href || pathname.startsWith(i.href + "/"));
  // Pages reached from the More screen keep "More" highlighted.
  const routeIdx = matched === -1 ? ITEMS.length - 1 : matched;
  // Optimistic: the pill jumps to the tapped tab immediately and only
  // yields once the route actually changes.
  const shown = drag ?? (pending && pending.from === pathname ? pending.idx : routeIdx);

  function indexAt(clientX: number) {
    const rect = trackRef.current!.getBoundingClientRect();
    const ratio = (clientX - rect.left) / rect.width;
    return Math.min(ITEMS.length - 1, Math.max(0, Math.floor(ratio * ITEMS.length)));
  }

  return (
    // An iOS-style tab bar: full width, pinned to the very bottom, glass,
    // with room for the home indicator. Slide a finger along it to switch.
    <nav
      className="mobile-tabbar fixed inset-x-0 bottom-0 z-40 select-none md:hidden"
      style={{ touchAction: "none", paddingBottom: "max(env(safe-area-inset-bottom), 6px)" }}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        const idx = indexAt(e.clientX);
        setDrag(idx);
        router.prefetch(ITEMS[idx].href);
      }}
      onPointerMove={(e) => {
        if (drag === null) return;
        const idx = indexAt(e.clientX);
        if (idx !== drag) setDrag(idx);
      }}
      onPointerUp={(e) => {
        const idx = indexAt(e.clientX);
        setDrag(null);
        if (idx !== routeIdx) {
          setPending({ idx, from: pathname });
          router.push(ITEMS[idx].href);
        }
      }}
      onPointerCancel={() => setDrag(null)}
    >
      <div ref={trackRef} className="relative mx-auto flex max-w-lg items-stretch px-2 pt-1.5">
        {ITEMS.map((item, i) => {
          const active = i === shown;
          return (
            <div
              key={item.href}
              role="link"
              aria-label={item.label}
              aria-current={i === routeIdx ? "page" : undefined}
              className={cn("relative z-10 flex flex-1 flex-col items-center gap-[3px] pb-1 pt-0.5 text-[10.5px] font-semibold tracking-[-0.01em] transition-transform duration-150", drag === i && "scale-[0.92]")}
            >
              <span className={cn("flex h-7 w-12 items-center justify-center rounded-full transition-colors duration-200", active && "bg-accent-soft")}>
                <item.icon className={cn("size-[22px] transition-colors", active ? "text-accent" : "text-foreground-subtle")} weight={active ? "bold" : "duotone"} />
              </span>
              <span className={cn("transition-colors", active ? "text-accent" : "text-foreground-subtle")}>{item.label}</span>
            </div>
          );
        })}
      </div>
    </nav>
  );
}
