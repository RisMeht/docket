/** Small, dependency-free color math shared by the theme system: WCAG
 * contrast (the same formula used to audit every built-in scene's accent
 * color this session) and HSL adjustment, so a color derived from
 * anything unpredictable — like a photo a student uploads — can be
 * pulled to a guaranteed-readable lightness instead of just trusted. */

export type RGB = [number, number, number];

export function rgbToHex([r, g, b]: RGB): string {
  return `#${[r, g, b].map((c) => Math.round(c).toString(16).padStart(2, "0")).join("")}`;
}

function relativeLuminance([r, g, b]: RGB): number {
  const chan = (c: number) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * chan(r) + 0.7152 * chan(g) + 0.0722 * chan(b);
}

export function contrastRatio(a: RGB, b: RGB): number {
  const l1 = relativeLuminance(a);
  const l2 = relativeLuminance(b);
  const [hi, lo] = l1 > l2 ? [l1, l2] : [l2, l1];
  return (hi + 0.05) / (lo + 0.05);
}

export function rgbToHsl([r, g, b]: RGB): [number, number, number] {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  const l = (max + min) / 2;
  const d = max - min;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  if (d !== 0) {
    switch (max) {
      case r:
        h = ((g - b) / d) % 6;
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      default:
        h = (r - g) / d + 4;
    }
    h *= 60;
    if (h < 0) h += 360;
  }
  return [h, s, l];
}

export function hslToRgb(h: number, s: number, l: number): RGB {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let r = 0,
    g = 0,
    b = 0;
  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  return [(r + m) * 255, (g + m) * 255, (b + m) * 255];
}

/** Nudges a color's lightness (darker toward a light background, lighter
 * toward a dark one) until it hits the target contrast ratio against
 * `against`, preserving hue/saturation — the same technique used to fix
 * every built-in scene's accent color earlier, applied here to whatever
 * color comes out of a user's uploaded photo. Gives up gracefully (returns
 * the best it found) rather than producing a broken/inverted color. */
export function adjustForContrast(rgb: RGB, against: RGB, target = 4.5): RGB {
  const [h, s] = rgbToHsl(rgb);
  const bgIsDark = relativeLuminance(against) < 0.5;
  let best = rgb;
  let bestRatio = contrastRatio(rgb, against);
  for (let step = 0; step <= 50; step++) {
    const l = bgIsDark ? Math.min(0.92, 0.5 + step * 0.008) : Math.max(0.08, 0.5 - step * 0.008);
    const candidate = hslToRgb(h, s, l);
    const ratio = contrastRatio(candidate, against);
    if (ratio > bestRatio) {
      best = candidate;
      bestRatio = ratio;
    }
    if (ratio >= target) return candidate;
  }
  return best;
}
