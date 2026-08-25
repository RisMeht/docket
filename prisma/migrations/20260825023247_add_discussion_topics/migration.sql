-- CreateTable
CREATE TABLE "DiscussionTopic" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "courseId" TEXT NOT NULL,
    "canvasId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "message" TEXT,
    "htmlUrl" TEXT,
    "authorName" TEXT,
    "isAnnouncement" BOOLEAN NOT NULL DEFAULT false,
    "postedAt" DATETIME,
    "discussionType" TEXT,
    "canvasUpdatedAt" DATETIME,
    "deletedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "DiscussionTopic_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "DiscussionTopic_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "DiscussionTopic_userId_isAnnouncement_postedAt_idx" ON "DiscussionTopic"("userId", "isAnnouncement", "postedAt");

-- CreateIndex
CREATE INDEX "DiscussionTopic_userId_courseId_idx" ON "DiscussionTopic"("userId", "courseId");

-- CreateIndex
CREATE UNIQUE INDEX "DiscussionTopic_userId_canvasId_key" ON "DiscussionTopic"("userId", "canvasId");
