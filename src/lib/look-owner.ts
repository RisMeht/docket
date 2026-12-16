import { LOOK_STORAGE } from "@/lib/look-storage";

/*
 * Whose look and prefs this browser holds. A browser shared by two students
 * (a family laptop, a school lab) used to hand the first one's theme, scene,
 * Today layout and other choices to the next account that signed in, and
 * even back them up to that account. Now the browser remembers the owner,
 * and a different account starts clean (then gets its own look back from
 * the account).
 */
export const LOOK_OWNER_KEY = "docket-look-owner";

/** One person's choices on this browser. Device facts (installed app, push,
 * time zone note, offline queue, scans) stay. */
export const PERSONAL_KEYS: readonly string[] = [
  ...Object.values(LOOK_STORAGE),
  "docket-custom-theme", "docket-scene-workspace", "docket-sidebar", "docket-dashboard-widgets", "docket-wellbeing",
  "docket-today-tab", "docket-everything-by", "docket-today-more-hidden", "docket-xmas", "docket-xmas-scene", "docket-xmas-scene-v2",
  "docket-seen-version", "docket-updates-seen", "docket-invite-prompt-until", "docket-tour-seen", "docket-tour-chapters", "docket-tour-run",
  "docket-recent-searches", "docket-event-colors", "docket-focus-sound", "docket-haptic", "docket-desc-size", "docket-kept-classes",
  "docket-missing-tip-seen", "docket-recap-seen", "docket-turnin-tip", "docket-canvas-alert-seen", "docket-locker-seen",
  "docket-holiday-26-welcome", "docket-holiday-event-26-welcome", "docket-prompt-day", "docket-first-open",
];

/** What to do with this browser's saved choices for the signed-in account.
 *  - "keep": they're this account's (or the first account on a browser that
 *    had choices from before owners were tracked).
 *  - "reset": they belong to someone else.
 * A brand-new account (made in the last day) with no saved look of its own
 * never adopts what was already in the browser. */
export function lookOwnerAction(input: { owner: string | null; mine: readonly string[]; hasLocal: boolean; accountHasLook: boolean; createdAt?: string | null; now?: number }): "keep" | "reset" {
  const { owner, mine, hasLocal, accountHasLook, createdAt, now = Date.now() } = input;
  if (owner) return mine.includes(owner) ? "keep" : "reset";
  if (!hasLocal || accountHasLook) return "keep";
  const made = createdAt ? Date.parse(createdAt) : NaN;
  return Number.isFinite(made) && now - made < 24 * 60 * 60 * 1000 ? "reset" : "keep";
}
