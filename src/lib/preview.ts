/**
 * The private-preview lock for test.docketplanner.me. Off since Dec 8,
 * 2026: anyone can sign up and use the test site. It stays out of search
 * (X-Robots-Tag in proxy.ts, robots.txt and the robots meta in the root
 * layout) and keeps its "Test site" badge. Set to true to lock it to the
 * accounts below again.
 */
export const PRIVATE_PREVIEW: boolean = false;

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
