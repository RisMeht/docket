/* Features rolled out by SiteFlag JSON { everyone, emails }: on for the test
   site, localhost and admin accounts, plus whoever the flag lists. The admin
   Switches card flips `everyone` (the email list is kept). The test site
   shares the production database, so flipping it there flips production.
   Group projects and the Holiday event were rolled out to everyone and their
   flags removed on 2026-12-11; Canvas emails keeps its switch as the off
   switch for outgoing mail. */
export const ROLLOUTS = {
  "canvas-emails": { title: "Canvas emails for everyone", hint: "Grade, announcement and due-date emails from Canvas. Off: only admins and listed emails." },
  // Owner: Rishaan. Added 2026-12-11, OFF. Strict: sends only with
  // everyone on (no test-site or admin default). Remove by 2027-02-01: keep
  // it on and delete the flag, or delete the reminders.
  "connect-reminders": { title: "Connect Canvas reminder emails", hint: "Day 1 and day 3 emails to new students who haven't connected Canvas. Off: nobody gets them (not even admins)." },
  // Owner: Rishaan. Added 2026-12-16, OFF. Until Google verifies the app:
  // unverified apps show a warning screen. Remove once it's verified and on
  // for everyone (lib/google-tasks-flag.ts).
  "google-tasks": { title: "Google Tasks import for everyone", hint: "Settings > Calendars > Google Tasks. Off: only the owner's account and listed emails (Google hasn't verified the app yet)." },
} as const;
export type RolloutKey = keyof typeof ROLLOUTS;
export const ROLLOUT_KEYS = Object.keys(ROLLOUTS) as RolloutKey[];

export type Rollout = { everyone: boolean; emails: string[] };

export function parseRollout(value: string | null | undefined): Rollout {
  try {
    const v = value ? (JSON.parse(value) as Partial<Rollout>) : {};
    return { everyone: v.everyone === true, emails: Array.isArray(v.emails) ? v.emails.map((e) => String(e).toLowerCase()) : [] };
  } catch {
    return { everyone: false, emails: [] };
  }
}

/** The new stored value: `everyone` changed, the email list untouched. */
export function setEveryone(value: string | null | undefined, everyone: boolean): string {
  return JSON.stringify({ ...parseRollout(value), everyone });
}
