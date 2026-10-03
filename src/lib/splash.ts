/** iPhone launch screens for the home-screen app: [points wide, points
 * tall, pixel ratio]. iOS picks the one whose media query matches. */
export const SPLASH_DEVICES: [number, number, number][] = [
  [440, 956, 3],
  [402, 874, 3],
  [430, 932, 3],
  [393, 852, 3],
  [428, 926, 3],
  [390, 844, 3],
  [375, 812, 3],
  [414, 896, 3],
  [414, 896, 2],
  [375, 667, 2],
  [414, 736, 3],
];

export function splashStartupImages() {
  return SPLASH_DEVICES.map(([w, h, r]) => ({
    url: `/splash/${w * r}x${h * r}`,
    media: `(device-width: ${w}px) and (device-height: ${h}px) and (-webkit-device-pixel-ratio: ${r}) and (orientation: portrait)`,
  }));
}
