import { memo, useMemo } from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from "react-native-svg";

/** Hex to [h, s, l] (0-360, 0-1, 0-1). */
function hsl(hex: string): [number, number, number] {
  const m = hex.replace("#", "");
  const full = m.length === 3 ? m.split("").map((c) => c + c).join("") : m.slice(0, 6);
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}
const css = (h: number, s: number, l: number) => `hsl(${Math.round(((h % 360) + 360) % 360)}, ${Math.round(s * 100)}%, ${Math.round(l * 100)}%)`;

/** A small seeded random, so a class always gets the same artwork. */
function rng(seed: string) {
  let x = 2166136261;
  for (let i = 0; i < seed.length; i++) x = Math.imul(x ^ seed.charCodeAt(i), 16777619);
  return () => {
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    return ((x >>> 0) % 10000) / 10000;
  };
}

/**
 * Textured gradient artwork made from a colour (the projects inspo): a
 * deep gradient, a soft glow and a band of fine vertical strokes like a
 * sound wave. Seeded by id, so each class keeps its own picture. Text on
 * it is always white with a darkened lower edge for contrast.
 */
export const ArtCover = memo(function ArtCover({ color, seed, style, width = 400, height = 360 }: { color: string; seed: string; style?: StyleProp<ViewStyle>; width?: number; height?: number }) {
  const art = useMemo(() => {
    const [h, s0] = hsl(/^#/.test(color) ? color : "#5b6cff");
    const s = Math.max(0.55, s0);
    const r = rng(seed);
    const turn = r() > 0.5 ? 1 : -1;
    const a = css(h, s, 0.46);
    const b = css(h + 38 * turn, s, 0.4);
    const c = css(h - 150 * turn, Math.min(1, s + 0.1), 0.58);
    const wave = css(h + 70 * turn, Math.min(1, s + 0.15), 0.55);
    const n = 120;
    const phase = r() * 6;
    const freq = 0.035 + r() * 0.04;
    const tilt = (r() - 0.5) * 0.9;
    const strokes = Array.from({ length: n }, (_, i) => {
      const env = Math.pow(Math.sin((i / n) * Math.PI), 0.8);
      const amp = (0.35 + 0.65 * ((Math.sin(i * freq * 6 + phase) + 1) / 2)) * env * (0.6 + 0.4 * r());
      const center = 0.5 + tilt * (i / n - 0.5);
      return { x: (i / n) * width, h: amp * height * 0.62, cy: center * height, o: 0.25 + 0.55 * r() };
    });
    return { a, b, c, wave, strokes, gx: 20 + r() * 60, gy: 25 + r() * 40 };
  }, [color, seed, width, height]);
  const id = `ac-${seed.replace(/[^a-z0-9]/gi, "")}`;
  return (
    <View style={[styles.wrap, style]} pointerEvents="none">
      <Svg width="100%" height="100%" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="xMidYMid slice">
        <Defs>
          <LinearGradient id={`${id}-bg`} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={art.a} />
            <Stop offset="1" stopColor={art.b} />
          </LinearGradient>
          <RadialGradient id={`${id}-glow`} cx={`${art.gx}%`} cy={`${art.gy}%`} r="60%">
            <Stop offset="0" stopColor={art.c} stopOpacity="0.95" />
            <Stop offset="1" stopColor={art.c} stopOpacity="0" />
          </RadialGradient>
          <LinearGradient id={`${id}-shade`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#000" stopOpacity="0.18" />
            <Stop offset="0.45" stopColor="#000" stopOpacity="0" />
            <Stop offset="1" stopColor="#000" stopOpacity="0.42" />
          </LinearGradient>
        </Defs>
        <Rect width={width} height={height} fill={`url(#${id}-bg)`} />
        <Rect width={width} height={height} fill={`url(#${id}-glow)`} />
        {art.strokes.map((k, i) => (
          <Rect key={i} x={k.x} y={k.cy - k.h / 2} width={width / 120 - 1.1} height={k.h} rx={1} fill={art.wave} opacity={k.o} />
        ))}
        <Rect width={width} height={height} fill={`url(#${id}-shade)`} />
      </Svg>
    </View>
  );
});

const styles = StyleSheet.create({
  wrap: { overflow: "hidden" },
});
