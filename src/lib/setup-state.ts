/*
 * Whether an account has finished setup (onboarding). Kept under "setup" in
 * the account's settings JSON (User.workspaceEmoji, like the saved look), so
 * it needs no migration. "connected" and "skipped" (continued without
 * Canvas) both count as finished.
 *
 * Only accounts made from SETUP_GATE_FROM on are held to it: everyone who
 * signed up before simply carries on as they were.
 */
export type SetupState = "connected" | "skipped";
export const SETUP_GATE_FROM = Date.UTC(2026, 10, 18, 8); // Nov 18 2026, 00:00 Pacific

function parse(raw: string | null | undefined): Record<string, unknown> {
  try {
    const v: unknown = JSON.parse(raw ?? "null");
    return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

export function setupStateOf(raw: string | null | undefined): SetupState | null {
  const s = parse(raw).setup;
  return s === "connected" || s === "skipped" ? s : null;
}

/** The settings JSON with `setup` set, other keys untouched. */
export function withSetupState(raw: string | null | undefined, state: SetupState): string {
  return JSON.stringify({ ...parse(raw), setup: state });
}

/** True when this account must finish onboarding before using Docket. */
export function needsSetup(user: { createdAt: Date; workspaceEmoji?: string | null }, hasCanvas: boolean): boolean {
  if (hasCanvas) return false;
  if (user.createdAt.getTime() < SETUP_GATE_FROM) return false;
  return setupStateOf(user.workspaceEmoji) === null;
}
