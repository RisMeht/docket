/**
 * The `redesign` branch is a private preview on test.docketplanner.me:
 * only these accounts can use the app there. It's false everywhere else,
 * so merging this file changes nothing for anyone.
 */
export const PRIVATE_PREVIEW = true;

/** Rishaan's test accounts (the second is for trying onboarding). */
const TESTERS = ["dockettest@gmail.com", "onbardtest@nuevaschool.org"];

/** Who besides the admin gets in: the test account, plus any emails listed
 * in PREVIEW_EMAILS (comma-separated) on Vercel. */
export function canSeePreview(email: string): boolean {
  const e = email.toLowerCase();
  if (TESTERS.includes(e)) return true;
  const extra = (process.env.PREVIEW_EMAILS ?? "").toLowerCase().split(",").map((s) => s.trim()).filter(Boolean);
  return extra.includes(e);
}
