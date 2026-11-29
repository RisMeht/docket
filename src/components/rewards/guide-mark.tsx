import { Crown, Star, TrendingUp } from "@/components/icons";
import { TIERS, type GuideTier } from "@/lib/guide-tiers";
import { cn } from "@/lib/utils";

/** Each Guide tier's colour and icon, used everywhere a Guide is marked. */
export const TIER_LOOK: Record<GuideTier, { Icon: typeof Star; dot: string; tag: string; text: string }> = {
  rising: { Icon: TrendingUp, dot: "bg-sky-500", tag: "bg-sky-100 text-sky-900 dark:bg-sky-400/20 dark:text-sky-200", text: "text-sky-600 dark:text-sky-300" },
  guide: { Icon: Star, dot: "bg-amber-600", tag: "bg-amber-100 text-amber-900 dark:bg-amber-400/20 dark:text-amber-200", text: "text-amber-700 dark:text-amber-300" },
  og: { Icon: Crown, dot: "bg-violet-600", tag: "bg-violet-100 text-violet-900 dark:bg-violet-400/20 dark:text-violet-200", text: "text-violet-700 dark:text-violet-300" },
};

/** The little badge on the corner of an avatar. */
export function GuideMark({ tier, className }: { tier: GuideTier; className?: string }) {
  const { Icon, dot } = TIER_LOOK[tier];
  return (
    <span title={TIERS[tier].name} className={cn("absolute -bottom-0.5 -right-0.5 flex size-4 items-center justify-center rounded-full text-white shadow-[0_0_0_2px_var(--surface)]", dot, className)}>
      <Icon className="size-2.5" weight="bold" />
    </span>
  );
}

/** A small pill with the tier's short name. */
export function GuideTag({ tier, className }: { tier: GuideTier; className?: string }) {
  return <span className={cn("rounded-full px-1.5 py-px text-[12px] font-semibold", TIER_LOOK[tier].tag, className)}>{TIERS[tier].short}</span>;
}
