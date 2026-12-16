/*
 * The Canvas-connect funnel for the last N days of signups, from what each
 * account already stores: the steps it logged (account-state `funnel`), its
 * setup state, its Canvas connection, whether classes arrived, its first
 * Today visit and the days it came back. Pure, so it's tested.
 */
import { funnelEnvOf, funnelOf, type FunnelStep } from "@/lib/account-state";
import { setupStateOf } from "@/lib/setup-state";

export type FunnelUser = {
  createdAt: Date;
  workspaceEmoji: string | null;
  connectedAt: Date | null;
  hasClasses: boolean;
  firstTodayAt: Date | null;
  /** Days (YYYY-MM-DD, UTC) the student used Docket. */
  activeDays: string[];
};

export type FunnelRow = { id: string; label: string; n: number };
export type FunnelSplit = { key: string; signups: number; connected: number };
export type FunnelReport = { days: number; signups: number; rows: FunnelRow[]; ways: FunnelRow[]; byDevice: FunnelSplit[]; byBrowser: FunnelSplit[]; errors: { reason: string; n: number }[] };

const DAY = 86_400_000;
const has = (f: Partial<Record<FunnelStep, number>>, s: FunnelStep) => f[s] !== undefined;

export function connectFunnel(users: FunnelUser[], now: number, days = 30): FunnelReport {
  const recent = users.filter((u) => now - u.createdAt.getTime() <= days * DAY);
  const count = (pred: (u: FunnelUser, f: Partial<Record<FunnelStep, number>>) => boolean) => recent.filter((u) => pred(u, funnelOf(u.workspaceEmoji))).length;
  const backOn = (u: FunnelUser, n: number) => {
    const start = Date.parse(`${u.createdAt.toISOString().slice(0, 10)}T00:00:00Z`);
    return u.activeDays.some((d) => Date.parse(`${d}T00:00:00Z`) - start >= n * DAY);
  };
  const rows: FunnelRow[] = [
    { id: "signup", label: "Signed up", n: recent.length },
    { id: "school", label: "School found", n: count((u, f) => has(f, "school_found") || has(f, "connect_shown") || !!u.connectedAt) },
    { id: "shown", label: "Connect step shown", n: count((u, f) => has(f, "connect_shown") || !!u.connectedAt) },
    { id: "tried", label: "Tried a way", n: count((u, f) => has(f, "allow_clicked") || has(f, "bookmark_used") || has(f, "bookmark_ran") || has(f, "token_pasted") || !!u.connectedAt) },
    { id: "saved", label: "Canvas connected", n: count((u) => !!u.connectedAt) },
    { id: "sync", label: "Classes loaded", n: count((u) => u.hasClasses) },
    { id: "built", label: "Building done", n: count((u) => (u.workspaceEmoji ?? "").includes('"onboarding"') || setupStateOf(u.workspaceEmoji) === "connected") },
    { id: "today", label: "Opened Today", n: count((u) => !!u.firstTodayAt) },
    { id: "d2", label: "Came back day 2", n: count((u) => backOn(u, 1)) },
    { id: "d7", label: "Came back day 7", n: count((u) => backOn(u, 6)) },
  ];
  const ways: FunnelRow[] = [
    { id: "ext_detected", label: "Extension found", n: count((_, f) => has(f, "ext_detected")) },
    { id: "ext_outdated", label: "Old extension", n: count((_, f) => has(f, "ext_outdated")) },
    { id: "ext_install_clicked", label: "Add to Chrome clicked", n: count((_, f) => has(f, "ext_install_clicked")) },
    { id: "allow_clicked", label: "Allow tapped", n: count((_, f) => has(f, "allow_clicked")) },
    { id: "bookmark_shown", label: "Bookmark shown", n: count((_, f) => has(f, "bookmark_shown")) },
    { id: "bookmark_used", label: "Bookmark used", n: count((_, f) => has(f, "bookmark_used")) },
    { id: "token_shown", label: "Access key shown", n: count((_, f) => has(f, "token_shown")) },
    { id: "bookmark_ran", label: "Bookmark ran on Canvas", n: count((_, f) => has(f, "bookmark_ran")) },
    { id: "bookmark_timeout", label: "Bookmark never answered", n: count((_, f) => has(f, "bookmark_timeout")) },
    { id: "token_pasted", label: "Key pasted", n: count((_, f) => has(f, "token_pasted")) },
    { id: "token_checked", label: "Key checked OK", n: count((_, f) => has(f, "token_checked")) },
    { id: "token_saved", label: "Key saved", n: count((_, f) => has(f, "token_saved")) },
    { id: "import_started", label: "Import started", n: count((_, f) => has(f, "import_started")) },
    { id: "import_done", label: "Import finished", n: count((_, f) => has(f, "import_done")) },
    { id: "import_failed", label: "Import failed", n: count((_, f) => has(f, "import_failed")) },
    { id: "skipped", label: "Skipped", n: count((u, f) => has(f, "skipped") || setupStateOf(u.workspaceEmoji) === "skipped") },
    { id: "finish_later", label: "Finish on a computer", n: count((_, f) => has(f, "finish_later")) },
    { id: "connect_card_clicked", label: "Connect card on Today", n: count((_, f) => has(f, "connect_card_clicked")) },
    { id: "banner_clicked", label: "Connect banner", n: count((_, f) => has(f, "banner_clicked")) },
  ];
  const split = (key: (u: FunnelUser) => string): FunnelSplit[] => {
    const m = new Map<string, FunnelSplit>();
    for (const u of recent) {
      const k = key(u);
      const s = m.get(k) ?? { key: k, signups: 0, connected: 0 };
      s.signups++;
      if (u.connectedAt) s.connected++;
      m.set(k, s);
    }
    return [...m.values()].sort((a, b) => b.signups - a.signups);
  };
  const errs = new Map<string, number>();
  for (const u of recent) {
    try {
      const e = (JSON.parse(u.workspaceEmoji ?? "{}") as { funnelErrors?: unknown }).funnelErrors;
      if (Array.isArray(e)) for (const r of e) if (typeof r === "string") errs.set(r, (errs.get(r) ?? 0) + 1);
    } catch { /* not JSON */ }
  }
  return {
    days,
    signups: recent.length,
    rows,
    ways,
    byDevice: split((u) => funnelEnvOf(u.workspaceEmoji)?.device ?? "not recorded"),
    byBrowser: split((u) => funnelEnvOf(u.workspaceEmoji)?.browser ?? "not recorded"),
    errors: [...errs.entries()].map(([reason, n]) => ({ reason, n })).sort((a, b) => b.n - a.n),
  };
}
