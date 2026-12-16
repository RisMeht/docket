import { guideFromJson, guideSinceFromJson, guideTierFromJson } from "@/lib/guide";
import { lookFromJson } from "@/lib/saved-look";
import { ambassadorFromJson } from "@/lib/referral";
import { NextResponse } from "next/server";
import { getCurrentUser, getSession } from "@/lib/auth";
import { isAdminEmail } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
import { getHomeContext } from "@/lib/workspace-access";
import { parseAppearance } from "@/lib/workspace-appearance";
import { hiddenTipsOf } from "@/lib/account-state";
import { googleTasksAllowed } from "@/lib/google-tasks-flag";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ user: null });
  // Every id that is this same person (their own workspaces), so a saved
  // look on this browser is recognized as theirs (lib/look-owner.ts).
  const lookOwners = user.workspaceGroupId
    ? [user.workspaceGroupId, ...(await prisma.user.findMany({ where: { workspaceGroupId: user.workspaceGroupId }, select: { id: true } })).map((u) => u.id)]
    : [user.id];

  const connection = await prisma.canvasConnection.findUnique({
    where: { userId: user.id },
    select: {
      baseUrl: true,
      canvasName: true,
      lastSyncedAt: true,
      lastSyncStatus: true,
      lastSyncError: true,
      tokenExpiresAt: true,
      createdAt: true,
      connectionSource: true,
    },
  });

  const googleCalendarConnection = await prisma.googleCalendarConnection.findUnique({
    where: { userId: user.id },
    select: { googleEmail: true, createdAt: true },
  });

  // In a shared workspace, say whose it is so the app can show a banner and
  // hide what members can't change.
  const home = await getHomeContext(user.id);
  if (!home) return NextResponse.json({ user: null });
  const viewer = home.viewing ? await prisma.user.findUnique({ where: { id: home.homeId }, select: { id: true, name: true } }) : null;

  return NextResponse.json({
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      timezone: user.timezone,
      isAdmin: isAdminEmail(user.email),
      isGuide: guideSinceFromJson(user.workspaceEmoji) !== null,
      guideSince: guideSinceFromJson(user.workspaceEmoji),
      guideTier: guideTierFromJson(user.workspaceEmoji),
      ambassador: ambassadorFromJson(user.workspaceEmoji)?.name ?? null,
      guideCelebrate: await (async () => {
        const g = guideFromJson(user.workspaceEmoji);
        return !!g && g.celebrated !== guideTierFromJson(user.workspaceEmoji) && !(await getSession())?.via;
      })(),
      emailVerified: user.emailVerified,
      emailNotificationsEnabled: user.emailNotificationsEnabled,
      weeklySummaryEnabled: user.weeklySummaryEnabled,
      notificationEmail: user.notificationEmail,
      workspaceLabel: user.workspaceLabel,
      workspaceEmoji: user.workspaceEmoji,
      workspaceAppearance: parseAppearance(user.workspaceEmoji),
      inWorkspaceGroup: Boolean(user.workspaceGroupId),
      lookOwners,
      // Google Tasks import, until Google verifies the app (lib/google-tasks-flag).
      googleTasks: await googleTasksAllowed(user),
      createdAt: user.createdAt,
      look: lookFromJson(user.workspaceEmoji),
      hiddenTips: hiddenTipsOf(user.workspaceEmoji),
      // Set when you're viewing someone else's shared workspace.
      sharedViewer: viewer ? { id: viewer.id, name: viewer.name } : null,
    },
    // keyExpired: the Canvas key ran out, so it's connected in name only.
    canvasConnection: connection ? { ...connection, keyExpired: !!connection.tokenExpiresAt && connection.tokenExpiresAt.getTime() < Date.now() } : null,
    googleCalendarConnection,
  });
}
