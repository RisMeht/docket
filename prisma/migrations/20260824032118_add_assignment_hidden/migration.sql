-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Assignment" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "courseId" TEXT NOT NULL,
    "canvasId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "htmlUrl" TEXT,
    "pointsPossible" REAL,
    "submissionTypes" TEXT NOT NULL DEFAULT '[]',
    "dueAt" DATETIME,
    "lockAt" DATETIME,
    "unlockAt" DATETIME,
    "workflowState" TEXT NOT NULL DEFAULT 'published',
    "canvasUpdatedAt" DATETIME,
    "submissionStatus" TEXT,
    "submittedAt" DATETIME,
    "grade" TEXT,
    "score" REAL,
    "excused" BOOLEAN NOT NULL DEFAULT false,
    "missingFlag" BOOLEAN NOT NULL DEFAULT false,
    "late" BOOLEAN NOT NULL DEFAULT false,
    "starred" BOOLEAN NOT NULL DEFAULT false,
    "priority" TEXT,
    "completedOverride" BOOLEAN,
    "completedAt" DATETIME,
    "personalNotes" TEXT,
    "listId" TEXT,
    "reminderAt" DATETIME,
    "hidden" BOOLEAN NOT NULL DEFAULT false,
    "deletedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Assignment_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Assignment_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Assignment_listId_fkey" FOREIGN KEY ("listId") REFERENCES "List" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Assignment" ("canvasId", "canvasUpdatedAt", "completedAt", "completedOverride", "courseId", "createdAt", "deletedAt", "description", "dueAt", "excused", "grade", "htmlUrl", "id", "late", "listId", "lockAt", "missingFlag", "name", "personalNotes", "pointsPossible", "priority", "reminderAt", "score", "starred", "submissionStatus", "submissionTypes", "submittedAt", "unlockAt", "updatedAt", "userId", "workflowState") SELECT "canvasId", "canvasUpdatedAt", "completedAt", "completedOverride", "courseId", "createdAt", "deletedAt", "description", "dueAt", "excused", "grade", "htmlUrl", "id", "late", "listId", "lockAt", "missingFlag", "name", "personalNotes", "pointsPossible", "priority", "reminderAt", "score", "starred", "submissionStatus", "submissionTypes", "submittedAt", "unlockAt", "updatedAt", "userId", "workflowState" FROM "Assignment";
DROP TABLE "Assignment";
ALTER TABLE "new_Assignment" RENAME TO "Assignment";
CREATE INDEX "Assignment_userId_dueAt_idx" ON "Assignment"("userId", "dueAt");
CREATE INDEX "Assignment_userId_courseId_idx" ON "Assignment"("userId", "courseId");
CREATE UNIQUE INDEX "Assignment_userId_canvasId_key" ON "Assignment"("userId", "canvasId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
