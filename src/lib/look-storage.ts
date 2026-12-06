/** Where the browser keeps the student's look (see saved-look.ts). Kept apart
 * from the account schema so client code can read it without loading zod. */
export const LOOK_STORAGE = { theme: "docket-theme", scene: "docket-scene", accent: "docket-accent", still: "docket-still", display: "docket-display", appearance: "docket-appearance", calendar: "docket-cal-prefs" } as const;
