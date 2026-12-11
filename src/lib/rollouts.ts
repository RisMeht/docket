/* Features rolled out by SiteFlag JSON { everyone, emails }: on for the test
   site, localhost and admin accounts, plus whoever the flag lists. The admin
   Switches card flips `everyone` (the email list is kept). The test site
   shares the production database, so flipping it there flips production. */
export const ROLLOUTS = {
  "shared-projects": { title: "Group projects for everyone", hint: "Shared tasks and group projects (Projects, Share, Group work on Today). Off: only admins and listed emails." },
  "canvas-emails": { title: "Canvas emails for everyone", hint: "Grade, announcement and due-date emails from Canvas. Off: only admins and listed emails." },
  "holiday-event": { title: "Holiday event for everyone", hint: "The Holiday event (Dec 9 to Jan 4). Off: only admins and listed emails." },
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
