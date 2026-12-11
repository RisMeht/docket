/** Docket's version: bump it with each new release at the top of RELEASES in
 * changelog.ts (a test fails if they drift). Kept apart from the release
 * notes so code that only needs the number doesn't load all of them. */
export const VERSION = "3.12.0";

/** The build this page is running (set at build time from the git commit). */
export const BUILD = process.env.NEXT_PUBLIC_BUILD ?? "dev";
