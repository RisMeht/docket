/** Shake to report a glitch (components/glitch-report.tsx): three hard jolts
 * within a second count as a shake. Pure, for tests. */
export function isShake(times: number[], now: number): boolean {
  return times.filter((t) => now - t < 1000).length >= 3;
}
