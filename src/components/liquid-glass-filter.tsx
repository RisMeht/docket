/** Renders once at the root. Defines the SVG filter that `.glass` (see
 * globals.css) references for real refraction of whatever's behind a
 * panel, on engines that support an SVG filter reference inside
 * backdrop-filter (Safari/WebKit) — a fractal-noise displacement map bends
 * the backdrop slightly, the way actual glass does, instead of just
 * blurring it flat. Zero-sized and non-interactive; this element renders
 * nothing visible on its own. */
export function LiquidGlassFilter() {
  return (
    <svg aria-hidden="true" style={{ position: "absolute", width: 0, height: 0, overflow: "hidden" }}>
      <filter id="liquid-glass-distortion" x="-20%" y="-20%" width="140%" height="140%">
        <feTurbulence type="fractalNoise" baseFrequency="0.008 0.012" numOctaves={2} seed={7} result="noise" />
        <feGaussianBlur in="noise" stdDeviation={2} result="softNoise" />
        <feDisplacementMap in="SourceGraphic" in2="softNoise" scale={18} xChannelSelector="R" yChannelSelector="G" />
      </filter>
    </svg>
  );
}
