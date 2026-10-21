import { guideSinceFromJson } from "@/lib/guide";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin";
import { handleApiError, jsonError } from "@/lib/api-helpers";
import { adminTablesReady } from "@/lib/admin-tables";
import { parseAppearance } from "@/lib/workspace-appearance";
import { readOnlyFromJson } from "@/lib/canvas/read-only";
import { readState, serverProgress } from "@/lib/rewards/server";

/**
 * Everything the admin deep dive shows about one student: activity and
 * setup only. Never the text of their notes, tasks, assignments or
 * messages, and never tokens or passwords.
 */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    await requireAdmin();
    const { id } = await ctx.params;
    const u = await prisma.user.findUnique({
      where: { id },
      include: {
        canvasConnection: { select: { connectionSource: true, canvasName: true, baseUrl: true, lastSyncedAt: true, lastSyncStatus: true, lastSyncError: true, tokenExpiresAt: true, createdAt: true } },
        googleCalendarConnection: { select: { googleEmail: true, createdAt: true } },
        icsCalendarConnections: { select: { label: true, provider: true, lastSyncedAt: true, lastSyncError: true } },
        pushSubscriptions: { select: { userAgent: true, lastUsedAt: true, createdAt: true } },
        _count: { select: { courses: true, assignments: true, tasks: true, notes: true, lists: true, bugReports: true } },
      },
    });
    if (!u) return jsonError("Not found", 404);

    const since90 = new Date(Date.now() - 90 * 86400_000).toISOString().slice(0, 10);
    const ready = await adminTablesReady();
    const [days, tabs, syncs, completed, missing, events, pages, ai, note, messages, siblings] = await Promise.all([
      prisma.userActivityDay.findMany({ where: { userId: id, day: { gte: since90 } }, select: { day: true, opens: true, activeMinutes: true } }),
      prisma.tabPresence.findMany({ where: { userId: id, lastSeenAt: { gte: new Date(Date.now() - 11 * 60_000) } }, select: { path: true, idle: true, device: true, startedAt: true, lastSeenAt: true } }),
      prisma.syncLog.findMany({ where: { userId: id }, orderBy: { startedAt: "desc" }, take: 10 }),
      prisma.assignment.count({ where: { userId: id, OR: [{ completedOverride: true }, { completedAt: { not: null } }] } }),
      prisma.assignment.count({ where: { userId: id, deletedAt: null, hidden: false, dueAt: { lt: new Date() }, completedOverride: null, completedAt: null, submittedAt: null } }),
      prisma.docketEvent.count({ where: { userId: id } }).catch(() => 0),
      ready ? prisma.pageView.findMany({ where: { userId: id }, orderBy: { at: "desc" }, take: 120, select: { path: true, device: true, at: true } }) : [],
      ready ? prisma.aiUsage.findMany({ where: { userId: id, day: { gte: since90 } }, select: { day: true, requests: true, tokensIn: true, tokensOut: true } }) : [],
      ready ? prisma.adminUserNote.findUnique({ where: { userId: id } }) : null,
      ready ? prisma.adminMessage.findMany({ where: { userId: id }, orderBy: { createdAt: "asc" }, take: 200 }) : [],
      u.workspaceGroupId ? prisma.user.findMany({ where: { workspaceGroupId: u.workspaceGroupId, NOT: { id } }, select: { id: true, name: true, workspaceLabel: true } }) : [],
    ]);

    const counts = new Map<string, number>();
    for (const p of pages) counts.set(p.path, (counts.get(p.path) ?? 0) + 1);
    const topPages = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([path, n]) => ({ path, n }));
    const sumAi = (n: number) => {
      const from = new Date(Date.now() - n * 86400_000).toISOString().slice(0, 10);
      return ai.filter((a) => a.day >= from).reduce((s, a) => ({ requests: s.requests + a.requests, tokens: s.tokens + a.tokensIn + a.tokensOut }), { requests: 0, tokens: 0 });
    };
    const appearance = parseAppearance(u.workspaceEmoji);
    let streak = 0;
    const active = new Set(days.map((d) => d.day));
    for (let i = 0; i < 366; i++) {
      const k = new Date(Date.now() - i * 86400_000).toISOString().slice(0, 10);
      if (active.has(k)) streak++;
      else if (i > 0) break;
    }

    // Rewards snapshot (numbers only).
    let rewards: { enabled: boolean; leagueOut: boolean; level: number; title: string; xp: number; spent: number; streak: number; badges: number; unlocked: number } | null = null;
    try {
      const stored = await readState(u.id);
      if (stored) {
        const p = await serverProgress(u.id, u.timezone, stored);
        rewards = { enabled: stored.prefs.enabled, leagueOut: stored.prefs.leagueOut, level: p.level, title: p.levelTitle, xp: p.earned, spent: stored.spent, streak: p.streak, badges: p.badges.filter((b) => b.earned).length, unlocked: stored.unlocked.length };
      }
    } catch {}

    return NextResponse.json({
      rewards,
      user: {
        id: u.id,
        name: u.name,
        email: u.email,
        timezone: u.timezone,
        isActive: u.isActive,
        createdAt: u.createdAt,
        lastLoginAt: u.lastLoginAt,
        lastLoginMethod: u.lastLoginMethod,
        loginCount: u.loginCount,
        lastActiveAt: u.lastActiveAt,
        lastPath: u.lastPath,
        totalOpens: u.totalOpens,
        totalActiveMinutes: u.totalActiveMinutes,
        emailVerified: u.emailVerified,
        emailNotifications: u.emailNotificationsEnabled,
        weeklySummary: u.weeklySummaryEnabled,
        workspaceLabel: u.workspaceLabel,
        scene: appearance.scene ?? null,
        canvasReadOnly: readOnlyFromJson(u.workspaceEmoji),
        guideSince: guideSinceFromJson(u.workspaceEmoji),
      },
      setup: {
        canvas: u.canvasConnection,
        google: u.googleCalendarConnection ? { email: u.googleCalendarConnection.googleEmail, since: u.googleCalendarConnection.createdAt } : null,
        ics: u.icsCalendarConnections,
        push: u.pushSubscriptions.map((p) => ({ device: deviceName(p.userAgent), lastUsedAt: p.lastUsedAt, since: p.createdAt })),
        workspaces: siblings,
      },
      counts: { ...u._count, completed, missing, events },
      activity: { days, streak, online: tabs, pages: pages.slice(0, 60), topPages },
      ai: { d7: sumAi(7), d30: sumAi(30), days: ai },
      syncs: syncs.map((s) => ({ status: s.status, startedAt: s.startedAt, finishedAt: s.finishedAt, error: s.errorMessage, created: s.created, updated: s.updated })),
      note: note ? { note: note.note, tags: safeTags(note.tags) } : { note: "", tags: [] },
      messages,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

function safeTags(raw: string): string[] {
  try {
    const v = JSON.parse(raw);
    return Array.isArray(v) ? v.filter((t) => typeof t === "string") : [];
  } catch {
    return [];
  }
}

function deviceName(ua: string | null): string {
  if (!ua) return "Unknown device";
  const os = /iPhone/.test(ua) ? "iPhone" : /iPad/.test(ua) ? "iPad" : /Android/.test(ua) ? "Android" : /Mac OS X/.test(ua) ? "Mac" : /Windows/.test(ua) ? "Windows" : /CrOS/.test(ua) ? "Chromebook" : /Linux/.test(ua) ? "Linux" : "Device";
  const browser = /Edg\//.test(ua) ? "Edge" : /CriOS|Chrome\//.test(ua) ? "Chrome" : /Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : "";
  return browser ? `${browser} on ${os}` : os;
}
