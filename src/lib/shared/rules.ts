/**
 * Rules for shared tasks and group projects, pure so they're tested and
 * the server checks them on every request.
 */
export type Role = "owner" | "member";
export type MemberStatus = "invited" | "active" | "declined";
export type ItemStatus = "todo" | "doing" | "done";

const FREE_MAIL = new Set(["gmail.com", "googlemail.com", "outlook.com", "hotmail.com", "live.com", "yahoo.com", "icloud.com", "me.com", "aol.com", "proton.me", "protonmail.com"]);

/** A school key: the Canvas host if connected, else a school email domain. */
export function schoolKey(canvasBaseUrl: string | null | undefined, email: string): string | null {
  if (canvasBaseUrl) {
    try { return new URL(canvasBaseUrl).hostname.toLowerCase(); } catch { /* fall through */ }
  }
  const domain = email.split("@")[1]?.toLowerCase() ?? "";
  return domain && !FREE_MAIL.has(domain) && !domain.endsWith("docket.local") ? domain : null;
}

/** Who may find whom in search: same school or friends, never blocked
 * either way, never someone who turned search off (friends still can). */
export function canFind(o: { sameSchool: boolean; friends: boolean; blocked: boolean; searchable: boolean }): boolean {
  if (o.blocked) return false;
  if (o.friends) return true;
  return o.sameSchool && o.searchable;
}

/** Who may invite whom: same rule as search, and never yourself. */
export const canInvite = (me: string, them: string, o: Parameters<typeof canFind>[0]) => me !== them && canFind(o);

/** What a member can do. Members edit the board and comment; only the
 * owner renames, deletes, removes people or marks it done for everyone. */
export function can(role: Role | null, status: MemberStatus | null, action: "view" | "edit" | "comment" | "invite" | "manage" | "nudge"): boolean {
  if (!role || status !== "active") return action === "view" && status === "invited";
  if (role === "owner") return true;
  return action !== "manage";
}

export const NUDGE_GAP_MS = 6 * 60 * 60 * 1000;
/** A friendly nudge: one per person every 6 hours, never yourself. */
export function nudgeAllowed(lastNudgedAt: Date | null, now: Date, self: boolean): { ok: boolean; waitMin: number } {
  if (self) return { ok: false, waitMin: 0 };
  if (!lastNudgedAt) return { ok: true, waitMin: 0 };
  const wait = lastNudgedAt.getTime() + NUDGE_GAP_MS - now.getTime();
  return wait <= 0 ? { ok: true, waitMin: 0 } : { ok: false, waitMin: Math.ceil(wait / 60000) };
}

/** @mentions in a comment, matched to members by first name or full name
 * (case-insensitive, spaces as dots or underscores: @maya, @maya.lin). */
export function mentions(body: string, members: { userId: string; name: string }[]): string[] {
  const tags = [...body.matchAll(/@([\p{L}\p{N}._-]{2,40})/gu)].map((m) => m[1].toLowerCase().replace(/[._-]+/g, " ").trim());
  const out = new Set<string>();
  for (const t of tags) {
    for (const m of members) {
      const full = m.name.toLowerCase().trim();
      const first = full.split(/\s+/)[0];
      if (t === full || t === first) out.add(m.userId);
    }
  }
  return [...out];
}

/** Progress for one person: their assigned items done / assigned. */
export function progressOf(items: { assigneeId: string | null; status: string }[], userId: string): { done: number; total: number } {
  const mine = items.filter((i) => i.assigneeId === userId);
  return { done: mine.filter((i) => i.status === "done").length, total: mine.length };
}
