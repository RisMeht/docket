import * as React from "react";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { ChevronRight } from "@/components/icons";
import { cn } from "@/lib/utils";

/**
 * Apple-style inset grouped list (Settings, class info, account). A quiet
 * label sits outside a glass card; rows inside are hairline-separated.
 *
 *   <GroupedList label="Notifications" footer="Sent at most once a day.">
 *     <GroupedRow icon={<IconTile tile="#ff9f0a"><Bell /></IconTile>} title="Due soon" trailing={<Switch />} />
 *     <GroupedRow title="Quiet hours" detail="10 PM to 7 AM" href="/settings/quiet" />
 *   </GroupedList>
 */
export function GroupedList({
  label,
  footer,
  action,
  className,
  cardClassName,
  children,
}: {
  label?: React.ReactNode;
  footer?: React.ReactNode;
  /** A small control on the label's line (a "Show all" link). */
  action?: React.ReactNode;
  className?: string;
  cardClassName?: string;
  children: React.ReactNode;
}) {
  return (
    <section className={cn("lg-group", className)}>
      {(label || action) && (
        <div className="flex items-baseline justify-between gap-3">
          {label && <h3 className="lg-group-label">{label}</h3>}
          {action && <div className="pr-4 text-[12px]">{action}</div>}
        </div>
      )}
      <div className={cn("glass lg-group-card", cardClassName)}>{children}</div>
      {footer && <p className="lg-group-footer">{footer}</p>}
    </section>
  );
}

type RowBase = {
  icon?: React.ReactNode;
  title: React.ReactNode;
  /** Secondary text under the title. */
  subtitle?: React.ReactNode;
  /** A value shown on the right, before the trailing accessory (iOS "detail"). */
  detail?: React.ReactNode;
  /** A control on the right: a switch, a badge. Rows with href get a chevron. */
  trailing?: React.ReactNode;
  destructive?: boolean;
  className?: string;
};

export function GroupedRow(
  props: RowBase & ({ href: string; onClick?: never } | { onClick: () => void; href?: never } | { href?: undefined; onClick?: undefined })
) {
  const { icon, title, subtitle, detail, trailing, destructive, className } = props;
  const body = (
    <>
      {icon}
      <span className="flex min-w-0 flex-1 flex-col">
        <span className={cn("truncate text-[14px] font-medium leading-snug", destructive ? "text-danger" : "text-foreground")}>{title}</span>
        {subtitle && <span className="truncate text-[12px] leading-snug text-foreground-muted">{subtitle}</span>}
      </span>
      {detail && <span className="min-w-0 max-w-[50%] shrink truncate text-[13px] text-foreground-muted t-num">{detail}</span>}
      {trailing}
      {props.href && !trailing && <ChevronRight className="size-3.5 shrink-0 text-foreground-subtle" weight="bold" />}
    </>
  );
  const shared = { className: cn("lg-row", className), "data-has-icon": icon ? "" : undefined } as const;
  if (props.href) return <Link href={props.href} {...shared}>{body}</Link>;
  if (props.onClick) return <button type="button" onClick={props.onClick} {...shared}>{body}</button>;
  return <div {...shared}>{body}</div>;
}

/**
 * A small coloured squircle behind an icon. `tile` is any CSS colour
 * (defaults to the accent). `tone="soft"` is a tinted tile with a coloured
 * icon, for denser lists.
 */
export function IconTile({
  tile,
  tone = "solid",
  size = "md",
  className,
  children,
}: {
  tile?: string;
  tone?: "solid" | "soft";
  size?: "md" | "lg";
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <span
      aria-hidden
      className={cn("lg-icon-tile", className)}
      data-tone={tone === "soft" ? "soft" : undefined}
      data-size={size === "lg" ? "lg" : undefined}
      style={tile ? ({ "--tile": tile } as React.CSSProperties) : undefined}
    >
      {children}
    </span>
  );
}
