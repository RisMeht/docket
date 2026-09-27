-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_CanvasConnection" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "baseUrl" TEXT NOT NULL,
    "encryptedToken" TEXT,
    "encryptedRefreshToken" TEXT,
    "tokenExpiresAt" DATETIME,
    "connectionSource" TEXT NOT NULL DEFAULT 'token',
    "canvasUserId" TEXT,
    "canvasName" TEXT,
    "lastSyncedAt" DATETIME,
    "lastSyncStatus" TEXT,
    "lastSyncError" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "CanvasConnection_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_CanvasConnection" ("baseUrl", "canvasName", "canvasUserId", "createdAt", "encryptedRefreshToken", "encryptedToken", "id", "lastSyncError", "lastSyncStatus", "lastSyncedAt", "tokenExpiresAt", "updatedAt", "userId") SELECT "baseUrl", "canvasName", "canvasUserId", "createdAt", "encryptedRefreshToken", "encryptedToken", "id", "lastSyncError", "lastSyncStatus", "lastSyncedAt", "tokenExpiresAt", "updatedAt", "userId" FROM "CanvasConnection";
DROP TABLE "CanvasConnection";
ALTER TABLE "new_CanvasConnection" RENAME TO "CanvasConnection";
CREATE UNIQUE INDEX "CanvasConnection_userId_key" ON "CanvasConnection"("userId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
