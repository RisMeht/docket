import { memo, useMemo } from "react";
import { StyleSheet } from "react-native";
import Svg, { Circle, Defs, LinearGradient, Mask, Path, Pattern, RadialGradient, Rect, Stop } from "react-native-svg";
import { mix } from "../lib/theme";

function seeded(seed: string) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

/** The website's CourseCover: a class's color as a gradient with soft light
 * pools, a dot grain and contour lines, seeded by the class so it never changes. */
export const CourseCover = memo(function CourseCover({ seed, color, muted }: { seed: string; color: string; muted?: boolean }) {
  const hex = /^#[0-9a-f]{6}$/i.test(color) ? color : "#5856d6";
  const art = useMemo(() => {
    const r = seeded(seed);
    const cx = 620 + r() * 300;
    const cy = 40 + r() * 140;
    const ph = [r() * 6.28, r() * 6.28, r() * 6.28];
    const lines: string[] = [];
    for (let k = 0; k < 16; k++) {
      const base = 40 + k * 34;
      let d = "";
      for (let s = 0; s <= 64; s++) {
        const t = (s / 64) * Math.PI * 2;
        const wob = 1 + 0.16 * Math.sin(3 * t + ph[0] + k * 0.18) + 0.09 * Math.sin(5 * t + ph[1]) + 0.05 * Math.sin(8 * t + ph[2] - k * 0.1);
        d += `${s ? "L" : "M"}${(cx + Math.cos(t) * base * wob * 1.5).toFixed(1)} ${(cy + Math.sin(t) * base * wob * 0.8).toFixed(1)}`;
      }
      lines.push(d + "Z");
    }
    const pools = Array.from({ length: 3 }, (_, i) => ({ x: 120 + r() * 760, y: r() * 220, rr: 140 + r() * 160, light: i !== 1 }));
    return { lines, pools };
  }, [seed]);
  const id = `c${seed.replace(/[^a-z0-9]/gi, "").slice(-8)}`;
  const base = muted ? mix(hex, "#8e8e93", 0.6) : hex;
  return (
    <Svg width="100%" height="100%" viewBox="0 0 1000 220" preserveAspectRatio="xMidYMid slice" style={StyleSheet.absoluteFill}>
      <Defs>
        <LinearGradient id={`${id}b`} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={mix(base, "#ffffff", 0.38)} />
          <Stop offset="0.55" stopColor={base} />
          <Stop offset="1" stopColor={mix(base, "#000000", 0.3)} />
        </LinearGradient>
        {art.pools.map((p, i) => (
          <RadialGradient key={i} id={`${id}p${i}`}>
            <Stop offset="0" stopColor={p.light ? "#ffffff" : mix(base, "#000000", 0.45)} stopOpacity={p.light ? 0.38 : 0.45} />
            <Stop offset="1" stopColor={p.light ? "#ffffff" : "#000000"} stopOpacity="0" />
          </RadialGradient>
        ))}
        <Pattern id={`${id}d`} width="14" height="14" patternUnits="userSpaceOnUse">
          <Circle cx="1.5" cy="1.5" r="1" fill="#ffffff" fillOpacity="0.16" />
        </Pattern>
        <LinearGradient id={`${id}f`} x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor="#ffffff" stopOpacity="0" />
          <Stop offset="0.35" stopColor="#ffffff" stopOpacity="0.5" />
          <Stop offset="1" stopColor="#ffffff" stopOpacity="1" />
        </LinearGradient>
        <Mask id={`${id}m`}>
          <Rect width="1000" height="220" fill={`url(#${id}f)`} />
        </Mask>
      </Defs>
      <Rect width="1000" height="220" fill={`url(#${id}b)`} />
      {art.pools.map((p, i) => (
        <Circle key={i} cx={p.x} cy={p.y} r={p.rr} fill={`url(#${id}p${i})`} />
      ))}
      <Rect width="1000" height="220" fill={`url(#${id}d)`} mask={`url(#${id}m)`} />
      {art.lines.map((d, i) => (
        <Path key={i} d={d} fill="none" stroke="#ffffff" strokeOpacity={i % 4 === 0 ? 0.34 : 0.16} strokeWidth={i % 4 === 0 ? 1.4 : 1} mask={`url(#${id}m)`} />
      ))}
    </Svg>
  );
});
