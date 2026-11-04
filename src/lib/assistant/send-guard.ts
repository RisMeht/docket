import { createHmac, timingSafeEqual } from "node:crypto";

/*
 * The assistant only sends things to teachers that the student approved.
 * A draft comes with a draftId that seals who it goes to and the exact
 * words; sending needs that draftId back, so the model can't approve one
 * assignment's draft and post to another, or change the words after the
 * student said yes. A draft also can't be sent in the same request that
 * made it: the student has to answer first.
 */

const TTL_MS = 30 * 60_000;

function secret() {
  return process.env.SESSION_SECRET || "docket-dev-secret";
}

function sign(payload: string) {
  return createHmac("sha256", secret()).update(payload).digest("base64url");
}

const payloadFor = (userId: string, kind: string, target: string, text: string, exp: number) => `${userId}\n${kind}\n${target}\n${exp}\n${text.trim()}`;

export function makeDraftId(userId: string, kind: string, target: string, text: string, now = Date.now()): string {
  const exp = now + TTL_MS;
  return `${exp.toString(36)}.${sign(payloadFor(userId, kind, target, text, exp))}`;
}

export type DraftCheck = { ok: true } | { ok: false; reason: "missing" | "expired" | "mismatch" };

export function checkDraftId(draftId: unknown, userId: string, kind: string, target: string, text: string, now = Date.now()): DraftCheck {
  if (typeof draftId !== "string" || !draftId.includes(".")) return { ok: false, reason: "missing" };
  const [expRaw, sig] = draftId.split(".", 2);
  const exp = parseInt(expRaw, 36);
  if (!Number.isFinite(exp)) return { ok: false, reason: "mismatch" };
  if (exp < now) return { ok: false, reason: "expired" };
  const want = Buffer.from(sign(payloadFor(userId, kind, target, text, exp)));
  const got = Buffer.from(sig ?? "");
  return want.length === got.length && timingSafeEqual(want, got) ? { ok: true } : { ok: false, reason: "mismatch" };
}
