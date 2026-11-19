/*
 * Invite codes as people actually share them: "K7QM2P", "k7qm2p", or the
 * whole link (docketplanner.me/r/K7QM2P, /signup?ref=K7QM2P). Safe on the
 * client. The sign-up page saves the code on this device so it survives
 * Google sign-in and a page reload.
 */

const CODE = /^[A-Z2-9]{6}$/;
const KEY = "docket-invite-code";

export function parseInviteCode(raw: string): string | null {
  const s = raw.trim();
  if (!s) return null;
  const fromLink = s.match(/\/r\/([A-Za-z0-9]{6})(?![A-Za-z0-9])/)?.[1] ?? s.match(/[?&]ref=([A-Za-z0-9]{6})(?![A-Za-z0-9])/)?.[1];
  const code = (fromLink ?? s).toUpperCase().replace(/[\s-]/g, "");
  return CODE.test(code) ? code : null;
}

export function saveInviteCode(code: string) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ code, at: Date.now() }));
  } catch {
    /* private mode */
  }
}

/** A code saved here in the last 30 days, if any. */
export function savedInviteCode(): string | null {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "null") as { code?: string; at?: number } | null;
    if (!v?.code || !v.at || Date.now() - v.at > 30 * 86400_000) return null;
    return parseInviteCode(v.code);
  } catch {
    return null;
  }
}

export function forgetInviteCode() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* fine */
  }
}
