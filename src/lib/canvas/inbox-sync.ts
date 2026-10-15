import { prisma } from "@/lib/prisma";
import { hasPush, sendPush, type PushPayload } from "@/lib/push";
import { planWrites, runBatched, without } from "@/lib/canvas/write-changed";
import type { CanvasCalendarEvent, CanvasConversation, CanvasConversationMessage } from "@/lib/canvas/client";

export interface StoredMessage {
  id: string;
  author: string;
  body: string;
  createdAt: string;
  attachments: { name: string; url: string }[];
}

type Detail = { messages: CanvasConversationMessage[]; participants: { id: number; name: string }[] };

/** Only threads that changed since the last sync get their full messages
 * re-fetched, and at most this many per sync, so a big inbox never turns
 * a quick sync into dozens of Canvas calls. */
const MAX_DETAIL_FETCHES = 20;

function courseIdFromContext(code: string | null | undefined, courseIdMap: Map<number, string>): string | null {
  const m = code?.match(/^course_(\d+)$/);
  return m ? (courseIdMap.get(Number(m[1])) ?? null) : null;
}

/** Upserts the student's Canvas Inbox. `conversations === null` means the
 * fetch failed, so nothing is touched. `getDetail` fetches one thread's
 * messages (null when the source already inlined them, as the extension does). */
export async function upsertConversations(
  userId: string,
  conversations: CanvasConversation[] | null,
  courseIdMap: Map<number, string>,
  getDetail: ((canvasId: string) => Promise<Detail | null>) | null,
  inlineDetails?: Record<string, Detail | null>,
  isFullList = true
): Promise<void> {
  if (!conversations) return;
  // Stored messages aren't read back (that's a lot of database transfer on
  // every sync); only which threads still need their full messages.
  const existing = await prisma.canvasConversation.findMany({ where: { userId }, omit: { messagesJson: true } });
  const needsMessages = new Set(
    (
      await prisma.canvasConversation.findMany({
        where: { userId, OR: [{ messagesJson: "[]" }, { NOT: { messagesJson: { contains: '"attachments"' } } }] },
        select: { canvasId: true },
      })
    ).map((c) => c.canvasId)
  );
  const fetchedMessages = new Set<string>();
  // Changed threads past this sync's fetch cap keep their old count, so the
  // next sync still sees them as changed and fetches their messages.
  const deferred = new Set<string>();
  const byId = new Map(existing.map((e) => [e.canvasId, e]));

  let fetches = 0;
  const pushes: PushPayload[] = [];
  const recentCutoff = Date.now() - 6 * 3600_000;
  const rows: { userId: string; canvasId: string; subject: string; preview: string | null; participants: string; messagesJson: string; messageCount: number; workflowState: string; contextName: string | null; lastMessageAt: Date | null; courseId: string | null; deletedAt: Date | null }[] = [];
  const work = conversations.map(async (c) => {
    const canvasId = String(c.id);
    const prev = byId.get(canvasId);
    const lastMessageAt = c.last_message_at ? new Date(c.last_message_at) : null;
    const changed = !prev || prev.messageCount !== c.message_count || prev.lastMessageAt?.getTime() !== lastMessageAt?.getTime();

    let messagesJson = "[]";
    let participants = (c.participants ?? []).map((p) => p.name);
    let lastAuthor: string | null = null;
    let detail: Detail | null = inlineDetails?.[canvasId] ?? null;
    // Threads past the per-sync cap were stored with only a preview; they
    // get their full messages (and attachments) on a later sync.
    // Threads stored before attachments were kept (no "attachments" key)
    // are re-fetched once too, so their files show up.
    const neverFetched = Boolean(prev) && needsMessages.has(canvasId);
    if (!detail && (changed || neverFetched) && getDetail && fetches < MAX_DETAIL_FETCHES) {
      fetches++;
      detail = await getDetail(canvasId).catch(() => null);
    }
    if (!detail && changed && prev && getDetail) deferred.add(canvasId);
    if (detail) {
      const names = new Map(detail.participants.map((p) => [p.id, p.name]));
      if (detail.participants.length) participants = detail.participants.map((p) => p.name);
      const messages: StoredMessage[] = [...detail.messages]
        .sort((a, b) => a.created_at.localeCompare(b.created_at))
        .map((m) => ({
          id: String(m.id),
          author: names.get(m.author_id) ?? "Unknown",
          body: m.body ?? "",
          createdAt: m.created_at,
          // Files on the message, on messages it forwards, and a recorded
          // media comment all show as attachments.
          attachments: [...(m.attachments ?? []), ...(m.forwarded_messages ?? []).flatMap((f) => f.attachments ?? [])]
            .map((a) => ({ name: a.display_name, url: a.url }))
            .concat(m.media_comment?.url ? [{ name: m.media_comment.display_name || "Recording", url: m.media_comment.url }] : []),
        }));
      messagesJson = JSON.stringify(messages);
      fetchedMessages.add(canvasId);
      lastAuthor = messages.at(-1)?.author ?? null;
    }

    // A thread that changed, is unread (so someone else wrote) and is
    // recent gets a push — but never on the very first inbox sync.
    if (existing.length > 0 && changed && !deferred.has(canvasId) && c.workflow_state === "unread" && lastMessageAt && lastMessageAt.getTime() > recentCutoff) {
      const from = lastAuthor ?? c.context_name ?? "Canvas";
      pushes.push({ title: from, body: `${c.subject?.trim() || "New message"}: ${(c.last_message ?? "").slice(0, 140)}`, url: "/inbox", tag: `msg-${canvasId}`, kind: "messages" });
    }

    const data = {
      subject: c.subject?.trim() || "(No subject)",
      preview: c.last_message?.slice(0, 300) ?? null,
      participants: JSON.stringify(participants),
      messagesJson,
      messageCount: c.message_count,
      workflowState: c.workflow_state,
      contextName: c.context_name ?? null,
      lastMessageAt,
      courseId: courseIdFromContext(c.context_code, courseIdMap),
      deletedAt: null,
    };
    rows.push({ userId, canvasId, ...data });
  });
  // Small batches keep Canvas from being hammered in parallel.
  for (let i = 0; i < work.length; i += 5) await Promise.all(work.slice(i, i + 5));

  // A thread read in Docket stays read until a new message arrives, even if
  // Canvas still calls it unread (the read-only setting skips telling
  // Canvas, and the best-effort mark-read can fail).
  for (const r of rows) {
    const prev = byId.get(r.canvasId);
    if (prev?.workflowState === "read" && r.workflowState === "unread" && (prev.lastMessageAt?.getTime() ?? 0) === (r.lastMessageAt?.getTime() ?? 0)) r.workflowState = "read";
  }

  // Most syncs change nothing here; only new or changed threads are written.
  // Messages are only written when they were fetched this sync.
  const plan = planWrites(existing, rows, (r) => r.canvasId, (r) => (fetchedMessages.has(r.canvasId) ? without(r, "userId", "canvasId") : deferred.has(r.canvasId) ? without(r, "userId", "canvasId", "messagesJson", "messageCount", "lastMessageAt") : without(r, "userId", "canvasId", "messagesJson")));
  if (plan.creates.length) await prisma.canvasConversation.createMany({ data: plan.creates });
  await runBatched(plan.updates.map(([id, data]) => prisma.canvasConversation.update({ where: { id }, data })));

  if (pushes.length && (await hasPush(userId))) {
    for (const p of pushes.slice(0, 3)) await sendPush(userId, p);
  }

  // Only one page is fetched, so only a short inbox is known to be complete.
  if (isFullList && conversations.length < 50) {
    await prisma.canvasConversation.updateMany({
      where: { userId, deletedAt: null, canvasId: { notIn: conversations.map((c) => String(c.id)) } },
      data: { deletedAt: new Date() },
    });
  }
}

export async function upsertCanvasEvents(userId: string, events: CanvasCalendarEvent[] | null, courseIdMap: Map<number, string>): Promise<void> {
  if (!events) return;
  const live = events.filter((e) => e.workflow_state !== "deleted" && e.title);
  const rows = live.map((e) => ({
    userId,
    canvasId: String(e.id),
    title: e.title,
    description: e.description ?? null,
    startAt: e.start_at ? new Date(e.start_at) : null,
    endAt: e.end_at ? new Date(e.end_at) : null,
    allDay: Boolean(e.all_day),
    location: e.location_name || null,
    htmlUrl: e.html_url ?? null,
    contextName: e.context_name ?? null,
    courseId: courseIdFromContext(e.context_code, courseIdMap),
    deletedAt: null as Date | null,
  }));
  const stored = await prisma.canvasEvent.findMany({ where: { userId, canvasId: { in: rows.map((r) => r.canvasId) } } });
  const plan = planWrites(stored, rows, (r) => r.canvasId, (r) => without(r, "userId", "canvasId"));
  if (plan.creates.length) await prisma.canvasEvent.createMany({ data: plan.creates });
  await runBatched(plan.updates.map(([id, data]) => prisma.canvasEvent.update({ where: { id }, data })));
  const windowStart = new Date(Date.now() - 30 * 86400_000);
  await prisma.canvasEvent.updateMany({
    where: { userId, deletedAt: null, startAt: { gte: windowStart }, canvasId: { notIn: live.map((e) => String(e.id)) } },
    data: { deletedAt: new Date() },
  });
}
