"use client";

import { IntentLink } from "@/components/ui/intent-link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

/**
 * Classes and Grades are two views of the same thing, so they share one
 * place: this switch sits at the top of both pages (on a phone, the
 * Classes tab opens either one).
 */
export function ClassesSwitch() {
  const pathname = usePathname();
  const items = [
    { href: "/courses", label: "Classes" },
    { href: "/grades", label: "Grades" },
  ];
  return (
    <nav aria-label="Classes or grades" className="classes-switch glass-lite inline-flex rounded-full p-1 max-sm:flex max-sm:w-full">
      {items.map((item) => {
        const on = pathname === item.href;
        return (
          <IntentLink
            key={item.href}
            href={item.href}
            aria-current={on ? "page" : undefined}
            className={cn(
              "flex h-8 items-center rounded-full px-4 text-[13px] font-semibold transition-colors duration-200 max-sm:h-10 max-sm:flex-1 max-sm:justify-center",
              on ? "segment-pill relative text-foreground" : "text-foreground-muted hover:text-foreground"
            )}
          >
            {item.label}
          </IntentLink>
        );
      })}
    </nav>
  );
}
