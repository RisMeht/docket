-- CreateTable
CREATE TABLE "EmailCampaign" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "template" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "audience" TEXT NOT NULL,
    "sent" INTEGER NOT NULL DEFAULT 0,
    "skipped" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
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
    "notificationEmail" TEXT,
    "weeklySummaryEnabled" BOOLEAN NOT NULL DEFAULT true,
    "lastWeeklySummaryAt" DATETIME,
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
INSERT INTO "new_User" ("createdAt", "email", "emailNotificationsEnabled", "emailVerificationSentAt", "emailVerificationToken", "emailVerified", "id", "isActive", "lastActiveAt", "lastDueReminderSentAt", "lastLoginAt", "lastLoginMethod", "lastPath", "lastSeenAnnouncementId", "loginCount", "name", "passwordHash", "timezone", "totalActiveMinutes", "totalOpens", "updatedAt", "workspaceEmoji", "workspaceGroupId", "workspaceLabel") SELECT "createdAt", "email", "emailNotificationsEnabled", "emailVerificationSentAt", "emailVerificationToken", "emailVerified", "id", "isActive", "lastActiveAt", "lastDueReminderSentAt", "lastLoginAt", "lastLoginMethod", "lastPath", "lastSeenAnnouncementId", "loginCount", "name", "passwordHash", "timezone", "totalActiveMinutes", "totalOpens", "updatedAt", "workspaceEmoji", "workspaceGroupId", "workspaceLabel" FROM "User";
DROP TABLE "User";
ALTER TABLE "new_User" RENAME TO "User";
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");
CREATE UNIQUE INDEX "User_emailVerificationToken_key" ON "User"("emailVerificationToken");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
