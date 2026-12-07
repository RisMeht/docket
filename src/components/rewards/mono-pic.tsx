import { cn } from "@/lib/utils";

/** Initials as a picture: white letters on the color the student picked
 * (MONO_COLORS). Fills whatever round spot an avatar would, and the letters
 * scale with it. */
export function MonoPic({ color, initials, className }: { color: string; initials: string; className?: string }) {
  return (
    <span aria-hidden className={cn("@container grid size-full select-none place-items-center overflow-hidden rounded-full font-semibold leading-none tracking-[-0.01em] text-white", className)} style={{ background: color }}>
      <span className="text-[38cqw]">{initials}</span>
    </span>
  );
}
