import { cn } from "@/lib/utils";

/** The Winter Break candy cane (public/shop-art/candy-cane.svg), at text
 * size for prices and the wallet. */
export function CaneIcon({ className }: { className?: string }) {
  // A small static SVG: next/image would add nothing.
  // eslint-disable-next-line @next/next/no-img-element
  return <img src="/shop-art/candy-cane.svg" alt="" aria-hidden draggable={false} className={cn("pointer-events-none inline-block size-[1.1em] shrink-0 select-none align-[-0.15em] object-contain", className)} />;
}
