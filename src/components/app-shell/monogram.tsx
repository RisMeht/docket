import { cn } from "@/lib/utils";

/** Soft two-stop gradients, picked by name so each workspace keeps its colour. */
const GRADIENTS = [
  ["#7aa7ff", "#3b6fe0"],
  ["#8fd3b6", "#2f9e78"],
  ["#ffb38a", "#e8693a"],
  ["#c3a6ff", "#7b55e0"],
  ["#ff9fb8", "#e04f78"],
  ["#9fd8f0", "#2f8fbf"],
  ["#f2cf7a", "#d1951f"],
  ["#b9c0cc", "#7b8494"],
];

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

/**
 * An Apple-ID-style monogram: initials in white on a lit gradient disc with
 * a fine inner highlight. Used for workspaces instead of emoji.
 */
export function Monogram({ name, className }: { name: string; className?: string }) {
  const [from, to] = GRADIENTS[hash(name) % GRADIENTS.length];
  return (
    <span
      aria-hidden="true"
      className={cn(
        "relative flex size-8 shrink-0 select-none items-center justify-center overflow-hidden rounded-full text-[12px] font-semibold tracking-[-0.01em] text-white",
        className
      )}
      style={{
        background: `linear-gradient(160deg, ${from}, ${to})`,
        boxShadow: "inset 0 1px 0 rgba(255,255,255,0.45), inset 0 -1px 2px rgba(0,0,0,0.12), 0 1px 2px rgba(0,0,0,0.12)",
        textShadow: "0 1px 1px rgba(0,0,0,0.18)",
      }}
    >
      <span
        className="pointer-events-none absolute inset-x-0 top-0 h-1/2"
        style={{ background: "linear-gradient(180deg, rgba(255,255,255,0.28), rgba(255,255,255,0))" }}
      />
      <span className="relative">{initialsOf(name)}</span>
    </span>
  );
}
