"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Sun, Mail, CalendarRange, BookOpen, LayoutGrid } from "lucide-react";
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
    <div className="fixed inset-x-3 z-40 md:hidden" style={{ bottom: "calc(0.75rem + env(safe-area-inset-bottom))", viewTransitionName: "mobile-nav" }}>
      <nav
        className="glass relative mx-auto max-w-md select-none rounded-full p-1.5 shadow-[var(--shadow-lg)]"
        style={{ touchAction: "none" }}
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
        <div ref={trackRef} className="relative flex items-center">
          {shown >= 0 && (
            <div
              className="pointer-events-none absolute inset-y-0 left-0 p-0.5"
              style={{
                width: `${100 / ITEMS.length}%`,
                transform: `translate3d(${shown * 100}%,0,0)`,
                transition: "transform 260ms cubic-bezier(0.32, 0.72, 0, 1)",
              }}
            >
              <div className="size-full rounded-full bg-accent-soft" />
            </div>
          )}
          {ITEMS.map((item, i) => {
            const active = i === shown;
            return (
              <div
                key={item.href}
                role="link"
                aria-label={item.label}
                aria-current={i === routeIdx ? "page" : undefined}
                className="relative z-10 flex flex-1 flex-col items-center gap-0.5 py-2 text-[10px] font-medium"
              >
                <item.icon
                  className={cn("size-5 transition-colors", active ? "text-accent" : "text-foreground-subtle")}
                  strokeWidth={active ? 2.4 : 2}
                />
                <span className={cn("transition-colors", active ? "text-accent" : "text-foreground-subtle")}>{item.label}</span>
              </div>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
