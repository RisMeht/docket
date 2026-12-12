/** Whether the phone dock should tuck away after the page scrolled from
 * `last` to `y` (max = how far it can scroll). true = hide, false = show,
 * null = leave it. Small jitters do nothing; near the top or the bottom
 * (where iOS rubber-bands) it stays out. */
export function dockShouldHide(last: number, y: number, max: number): boolean | null {
  if (y < 48) return false;
  if (y > max - 24) return null;
  const d = y - last;
  if (d > 10) return true;
  if (d < -6) return false;
  return null;
}
