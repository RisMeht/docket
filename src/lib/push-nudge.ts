/* When to offer notifications: right after a moment of value (adding a
 * task, which is when "a ping before it's due" means something), only in
 * the installed app, never on the first day, and only once. Settings ›
 * Notifications stays the place to change it later. */
export const NUDGE_KEY = "docket-push-nudge";
export const FIRST_OPEN_KEY = "docket-first-open";
const DAY = 86400_000;

export function shouldNudgePush(o: { standalone: boolean; state: string; asked: boolean; firstOpen: number | null; now: number }): boolean {
  if (!o.standalone || o.asked || o.state !== "off") return false;
  return o.firstOpen != null && o.now - o.firstOpen >= DAY;
}
