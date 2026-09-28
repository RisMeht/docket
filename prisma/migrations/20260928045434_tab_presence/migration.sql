-- CreateTable
CREATE TABLE "TabPresence" (
    "tabId" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "path" TEXT NOT NULL,
    "idle" BOOLEAN NOT NULL DEFAULT false,
    "device" TEXT,
    "startedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastSeenAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "TabPresence_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_User" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "timezone" TEXT NOT NULL DEFAULT 'America/New_York',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "lastSeenAnnouncementId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "emailVerified" BOOLEAN NOT NULL DEFAULT false,
    "emailVerificationToken" TEXT,
    "emailVerificationSentAt" DATETIME,
    "emailNotificationsEnabled" BOOLEAN NOT NULL DEFAULT true,
    "lastDueReminderSentAt" DATETIME,
    "lastLoginAt" DATETIME,
    "lastLoginMethod" TEXT,
    "loginCount" INTEGER NOT NULL DEFAULT 0,
    "lastActiveAt" DATETIME,
    "lastPath" TEXT,
    "totalOpens" INTEGER NOT NULL DEFAULT 0,
    "totalActiveMinutes" INTEGER NOT NULL DEFAULT 0,
    "workspaceGroupId" TEXT,
    "workspaceLabel" TEXT,
    "workspaceEmoji" TEXT,
    CONSTRAINT "User_workspaceGroupId_fkey" FOREIGN KEY ("workspaceGroupId") REFERENCES "WorkspaceGroup" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_User" ("createdAt", "email", "emailNotificationsEnabled", "emailVerificationSentAt", "emailVerificationToken", "emailVerified", "id", "isActive", "lastActiveAt", "lastDueReminderSentAt", "lastLoginAt", "lastLoginMethod", "lastSeenAnnouncementId", "loginCount", "name", "passwordHash", "timezone", "totalOpens", "updatedAt", "workspaceEmoji", "workspaceGroupId", "workspaceLabel") SELECT "createdAt", "email", "emailNotificationsEnabled", "emailVerificationSentAt", "emailVerificationToken", "emailVerified", "id", "isActive", "lastActiveAt", "lastDueReminderSentAt", "lastLoginAt", "lastLoginMethod", "lastSeenAnnouncementId", "loginCount", "name", "passwordHash", "timezone", "totalOpens", "updatedAt", "workspaceEmoji", "workspaceGroupId", "workspaceLabel" FROM "User";
DROP TABLE "User";
ALTER TABLE "new_User" RENAME TO "User";
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");
CREATE UNIQUE INDEX "User_emailVerificationToken_key" ON "User"("emailVerificationToken");
CREATE TABLE "new_UserActivityDay" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "day" TEXT NOT NULL,
    "opens" INTEGER NOT NULL DEFAULT 1,
    "activeMinutes" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "UserActivityDay_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_UserActivityDay" ("day", "id", "opens", "userId") SELECT "day", "id", "opens", "userId" FROM "UserActivityDay";
DROP TABLE "UserActivityDay";
ALTER TABLE "new_UserActivityDay" RENAME TO "UserActivityDay";
CREATE INDEX "UserActivityDay_day_idx" ON "UserActivityDay"("day");
CREATE UNIQUE INDEX "UserActivityDay_userId_day_key" ON "UserActivityDay"("userId", "day");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE INDEX "TabPresence_lastSeenAt_idx" ON "TabPresence"("lastSeenAt");
