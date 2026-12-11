import { cn } from "@/lib/utils";
import { gradientFor, WORKSPACE_COLORS } from "@/lib/workspace-appearance";
import { DEFAULT_MONO } from "@/lib/rewards/avatar";
import { MonoPic } from "@/components/rewards/mono-pic";

function hash(s: string) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

export function initialsOf(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "D";
  return (parts.length === 1 ? parts[0].slice(0, 2) : parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

/** The colour a name gets when none was picked, so it never changes. */
export function defaultColorFor(name: string) {
  return WORKSPACE_COLORS[hash(name) % WORKSPACE_COLORS.length].id;
}

/**
 * A workspace's icon: its uploaded logo, or initials on a lit gradient.
 * Workspaces are squircle tiles (like app icons); people stay round, and a
 * person with no colour gets the default Blue initials picture (it used to
 * be a hashed gradient, gold for some names).
 */
export function Monogram({
  name,
  color,
  logo,
  shape = "circle",
  className,
}: {
  name: string;
  color?: string;
  logo?: string;
  shape?: "circle" | "tile";
  className?: string;
}) {
  if (shape === "circle" && !color && !logo) {
    return (
      <span aria-hidden="true" className={cn("relative flex size-8 shrink-0 text-[12px]", className)}>
        <MonoPic color={DEFAULT_MONO} initials={initialsOf(name)} />
      </span>
    );
  }
  const [from, to] = gradientFor(color ?? defaultColorFor(name));
  return (
    <span
      aria-hidden="true"
      className={cn(
        "relative flex size-8 shrink-0 select-none items-center justify-center overflow-hidden text-[12px] font-semibold tracking-[-0.01em] text-white",
        shape === "tile" ? "rounded-[28%]" : "rounded-full",
        className
      )}
      style={{
        background: logo ? "var(--surface, #fff)" : `linear-gradient(160deg, ${from}, ${to})`,
        boxShadow: logo
          ? "inset 0 0 0 1px color-mix(in srgb, var(--foreground, #000) 10%, transparent), 0 1px 2px rgba(0,0,0,0.12)"
          : "inset 0 1px 0 rgba(255,255,255,0.45), inset 0 -1px 2px rgba(0,0,0,0.12), 0 1px 2px rgba(0,0,0,0.12)",
        textShadow: "0 1px 1px rgba(0,0,0,0.18)",
      }}
    >
      {logo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={logo} alt="" className="size-full object-cover" draggable={false} />
      ) : (
        <>
          <span
            className="pointer-events-none absolute inset-x-0 top-0 h-1/2"
            style={{ background: "linear-gradient(180deg, rgba(255,255,255,0.28), rgba(255,255,255,0))" }}
          />
          <span className="relative">{initialsOf(name)}</span>
        </>
      )}
    </span>
  );
}
