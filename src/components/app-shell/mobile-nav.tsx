"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import { Sun, CalendarDays, CalendarRange, BookOpen, MoreHorizontal } from "lucide-react";
import { cn } from "@/lib/utils";

const ITEMS = [
  { href: "/today", label: "Today", icon: Sun },
  { href: "/upcoming", label: "Upcoming", icon: CalendarDays },
  { href: "/calendar", label: "Calendar", icon: CalendarRange },
  { href: "/courses", label: "Courses", icon: BookOpen },
  { href: "/settings", label: "More", icon: MoreHorizontal },
];

export function MobileNav() {
  const pathname = usePathname();
  return (
    <div
      className="fixed inset-x-3 z-40 md:hidden"
      style={{ bottom: "calc(0.75rem + env(safe-area-inset-bottom))" }}
    >
      <nav className="glass relative mx-auto flex max-w-md items-center justify-around rounded-full px-1.5 py-1.5 shadow-[var(--shadow-lg)]">
        {ITEMS.map((item) => {
          const active = pathname === item.href || pathname.startsWith(item.href + "/");
          return (
            <Link
              key={item.href}
              href={item.href}
              className="relative flex flex-1 flex-col items-center gap-0.5 rounded-full py-2 text-[10px] font-medium"
            >
              {active && (
                <motion.div
                  layoutId="mobile-nav-active"
                  className="absolute inset-x-2 inset-y-0.5 rounded-full bg-accent-soft"
                  transition={{ type: "spring", stiffness: 380, damping: 32 }}
                />
              )}
              <item.icon
                className={cn("relative z-10 size-5", active ? "text-accent" : "text-foreground-subtle")}
                strokeWidth={active ? 2.4 : 2}
              />
              <span className={cn("relative z-10", active ? "text-accent" : "text-foreground-subtle")}>
                {item.label}
              </span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
