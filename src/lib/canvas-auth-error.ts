import { DateTime } from "luxon";

/** Sync errors that mean the Canvas token stopped working (expired, revoked
 * or wrong), as opposed to Canvas being slow or down. */
export const CANVAS_AUTH_ERROR = /401|403|invalid.*token|token.*(invalid|expired|revoked)|unauthori[sz]ed|expired|access token|reconnect/i;

type Conn = { lastSyncStatus?: string | null; lastSyncError?: string | null; connectionSource?: string | null; tokenExpiresAt?: string | null } | null | undefined;

/** The token needs replacing: Canvas turned it down, or its end date passed. */
export function canvasTokenDead(c: Conn): boolean {
  if (!c) return false;
  if (c.lastSyncStatus === "error" && CANVAS_AUTH_ERROR.test(c.lastSyncError ?? "")) return true;
  return c.connectionSource === "token" && !!c.tokenExpiresAt && DateTime.fromISO(c.tokenExpiresAt) < DateTime.now();
}
