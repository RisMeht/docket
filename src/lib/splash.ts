/** Launch screens for the home-screen app: [points wide, points tall, pixel
 * ratio, iPad]. iOS picks the one whose media query matches exactly, so
 * every screen size needs its own (3.20.0: all current iPhones and iPads,
 * light and dark, iPads in both orientations). */
export const SPLASH_DEVICES: [number, number, number, boolean?][] = [
  // iPhones
  [440, 956, 3], // 16/17 Pro Max
  [420, 912, 3], // Air
  [402, 874, 3], // 16/17 Pro, 17
  [430, 932, 3], // 14/15 Pro Max, 15/16 Plus
  [393, 852, 3], // 14/15 Pro, 15, 16
  [428, 926, 3], // 12/13 Pro Max, 14 Plus
  [390, 844, 3], // 12/13/14, 12/13 Pro, 16e
  [375, 812, 3], // X, XS, 11 Pro, 12/13 mini
  [414, 896, 3], // XS Max, 11 Pro Max
  [414, 896, 2], // XR, 11
  [414, 736, 3], // 6/7/8 Plus
  [375, 667, 2], // 6/7/8, SE 2/3
  [320, 568, 2], // SE (1st)
  // iPads
  [1032, 1376, 2, true], // Pro 13 (M4)
  [1024, 1366, 2, true], // Pro 12.9, Air 13
  [834, 1210, 2, true], // Pro 11 (M4)
  [834, 1194, 2, true], // Pro 11, Air 11
  [820, 1180, 2, true], // Air 4/5, iPad 10/11
  [834, 1112, 2, true], // Pro 10.5, Air 3
  [810, 1080, 2, true], // iPad 7/8/9
  [768, 1024, 2, true], // iPad 5/6, mini 5
  [744, 1133, 2, true], // mini 6/7
];

export type SplashTheme = "light" | "dark";

/** The light and dark backgrounds, the same as #launch-splash in globals.css. */
export const SPLASH_LOOK = {
  light: { from: "#f8fafc", to: "#eef2f7", text: "#1f2937" },
  dark: { from: "#1f1f1f", to: "#191919", text: "#f3f4f6" },
} as const;

/** "<w>x<h>" or "<w>x<h>-dark", in pixels. */
export function splashSizes(): string[] {
  const out: string[] = [];
  for (const [w, h, r, pad] of SPLASH_DEVICES) {
    const sizes = pad ? [[w * r, h * r], [h * r, w * r]] : [[w * r, h * r]];
    for (const [pw, ph] of sizes) out.push(`${pw}x${ph}`, `${pw}x${ph}-dark`);
  }
  return out;
}

export function splashStartupImages() {
  const out: { url: string; media: string }[] = [];
  for (const [w, h, r, pad] of SPLASH_DEVICES) {
    const turns: ["portrait" | "landscape", number, number][] = pad ? [["portrait", w * r, h * r], ["landscape", h * r, w * r]] : [["portrait", w * r, h * r]];
    for (const [o, pw, ph] of turns) {
      const base = `(device-width: ${w}px) and (device-height: ${h}px) and (-webkit-device-pixel-ratio: ${r}) and (orientation: ${o})`;
      out.push({ url: `/splash/${pw}x${ph}`, media: `${base} and (prefers-color-scheme: light)` });
      out.push({ url: `/splash/${pw}x${ph}-dark`, media: `${base} and (prefers-color-scheme: dark)` });
    }
  }
  return out;
}
