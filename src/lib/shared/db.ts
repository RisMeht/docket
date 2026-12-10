import { prisma } from "@/lib/prisma";

/* Tables for shared tasks and group projects, created on first use.
   Additive and idempotent: IF NOT EXISTS everywhere, new tables only, no
   foreign keys to existing tables, nothing existing is read or changed.
   The statements are exactly what Prisma generates for these models
   (prisma migrate diff), so a later `prisma db push` sees no drift.
   The test site shares the production database: the first flagged request
   on either site creates them there. */
const POSTGRES_SQL: string[] = [
  "CREATE TABLE IF NOT EXISTS \"SharedProject\" (\n    \"id\" TEXT NOT NULL,\n    \"ownerId\" TEXT NOT NULL,\n    \"kind\" TEXT NOT NULL DEFAULT 'project',\n    \"title\" TEXT NOT NULL,\n    \"notes\" TEXT NOT NULL DEFAULT '',\n    \"dueAt\" TIMESTAMP(3),\n    \"assignmentId\" TEXT,\n    \"courseName\" TEXT,\n    \"doneAt\" TIMESTAMP(3),\n    \"createdAt\" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,\n    \"updatedAt\" TIMESTAMP(3) NOT NULL,\n\n    CONSTRAINT \"SharedProject_pkey\" PRIMARY KEY (\"id\")\n)",
  "CREATE TABLE IF NOT EXISTS \"SharedMember\" (\n    \"id\" TEXT NOT NULL,\n    \"projectId\" TEXT NOT NULL,\n    \"userId\" TEXT NOT NULL,\n    \"role\" TEXT NOT NULL DEFAULT 'member',\n    \"status\" TEXT NOT NULL DEFAULT 'invited',\n    \"doneForMe\" BOOLEAN NOT NULL DEFAULT false,\n    \"invitedBy\" TEXT,\n    \"lastNudgedAt\" TIMESTAMP(3),\n    \"createdAt\" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,\n\n    CONSTRAINT \"SharedMember_pkey\" PRIMARY KEY (\"id\")\n)",
  "CREATE TABLE IF NOT EXISTS \"SharedItem\" (\n    \"id\" TEXT NOT NULL,\n    \"projectId\" TEXT NOT NULL,\n    \"title\" TEXT NOT NULL,\n    \"status\" TEXT NOT NULL DEFAULT 'todo',\n    \"assigneeId\" TEXT,\n    \"dueAt\" TIMESTAMP(3),\n    \"position\" INTEGER NOT NULL DEFAULT 0,\n    \"createdBy\" TEXT NOT NULL,\n    \"createdAt\" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,\n    \"updatedAt\" TIMESTAMP(3) NOT NULL,\n\n    CONSTRAINT \"SharedItem_pkey\" PRIMARY KEY (\"id\")\n)",
  "CREATE TABLE IF NOT EXISTS \"SharedComment\" (\n    \"id\" TEXT NOT NULL,\n    \"projectId\" TEXT NOT NULL,\n    \"userId\" TEXT NOT NULL,\n    \"body\" TEXT NOT NULL,\n    \"link\" TEXT,\n    \"createdAt\" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,\n\n    CONSTRAINT \"SharedComment_pkey\" PRIMARY KEY (\"id\")\n)",
  "CREATE TABLE IF NOT EXISTS \"SharedSetting\" (\n    \"userId\" TEXT NOT NULL,\n    \"searchable\" BOOLEAN NOT NULL DEFAULT true,\n    \"updatedAt\" TIMESTAMP(3) NOT NULL,\n\n    CONSTRAINT \"SharedSetting_pkey\" PRIMARY KEY (\"userId\")\n)",
  "CREATE INDEX IF NOT EXISTS \"SharedProject_ownerId_idx\" ON \"SharedProject\"(\"ownerId\")",
  "CREATE INDEX IF NOT EXISTS \"SharedMember_userId_idx\" ON \"SharedMember\"(\"userId\")",
  "CREATE UNIQUE INDEX IF NOT EXISTS \"SharedMember_projectId_userId_key\" ON \"SharedMember\"(\"projectId\", \"userId\")",
  "CREATE INDEX IF NOT EXISTS \"SharedItem_projectId_idx\" ON \"SharedItem\"(\"projectId\")",
  "CREATE INDEX IF NOT EXISTS \"SharedItem_assigneeId_idx\" ON \"SharedItem\"(\"assigneeId\")",
  "CREATE INDEX IF NOT EXISTS \"SharedComment_projectId_createdAt_idx\" ON \"SharedComment\"(\"projectId\", \"createdAt\")",
  "DO $$ BEGIN\n  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'SharedMember_projectId_fkey') THEN\n    ALTER TABLE \"SharedMember\" ADD CONSTRAINT \"SharedMember_projectId_fkey\" FOREIGN KEY (\"projectId\") REFERENCES \"SharedProject\"(\"id\") ON DELETE CASCADE ON UPDATE CASCADE;\n  END IF;\nEND $$",
  "DO $$ BEGIN\n  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'SharedItem_projectId_fkey') THEN\n    ALTER TABLE \"SharedItem\" ADD CONSTRAINT \"SharedItem_projectId_fkey\" FOREIGN KEY (\"projectId\") REFERENCES \"SharedProject\"(\"id\") ON DELETE CASCADE ON UPDATE CASCADE;\n  END IF;\nEND $$",
  "DO $$ BEGIN\n  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'SharedComment_projectId_fkey') THEN\n    ALTER TABLE \"SharedComment\" ADD CONSTRAINT \"SharedComment_projectId_fkey\" FOREIGN KEY (\"projectId\") REFERENCES \"SharedProject\"(\"id\") ON DELETE CASCADE ON UPDATE CASCADE;\n  END IF;\nEND $$",
];

const SQLITE_SQL: string[] = [
  "CREATE TABLE IF NOT EXISTS \"SharedProject\" (\n    \"id\" TEXT NOT NULL PRIMARY KEY,\n    \"ownerId\" TEXT NOT NULL,\n    \"kind\" TEXT NOT NULL DEFAULT 'project',\n    \"title\" TEXT NOT NULL,\n    \"notes\" TEXT NOT NULL DEFAULT '',\n    \"dueAt\" DATETIME,\n    \"assignmentId\" TEXT,\n    \"courseName\" TEXT,\n    \"doneAt\" DATETIME,\n    \"createdAt\" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,\n    \"updatedAt\" DATETIME NOT NULL\n)",
  "CREATE TABLE IF NOT EXISTS \"SharedMember\" (\n    \"id\" TEXT NOT NULL PRIMARY KEY,\n    \"projectId\" TEXT NOT NULL,\n    \"userId\" TEXT NOT NULL,\n    \"role\" TEXT NOT NULL DEFAULT 'member',\n    \"status\" TEXT NOT NULL DEFAULT 'invited',\n    \"doneForMe\" BOOLEAN NOT NULL DEFAULT false,\n    \"invitedBy\" TEXT,\n    \"lastNudgedAt\" DATETIME,\n    \"createdAt\" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,\n    CONSTRAINT \"SharedMember_projectId_fkey\" FOREIGN KEY (\"projectId\") REFERENCES \"SharedProject\" (\"id\") ON DELETE CASCADE ON UPDATE CASCADE\n)",
  "CREATE TABLE IF NOT EXISTS \"SharedItem\" (\n    \"id\" TEXT NOT NULL PRIMARY KEY,\n    \"projectId\" TEXT NOT NULL,\n    \"title\" TEXT NOT NULL,\n    \"status\" TEXT NOT NULL DEFAULT 'todo',\n    \"assigneeId\" TEXT,\n    \"dueAt\" DATETIME,\n    \"position\" INTEGER NOT NULL DEFAULT 0,\n    \"createdBy\" TEXT NOT NULL,\n    \"createdAt\" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,\n    \"updatedAt\" DATETIME NOT NULL,\n    CONSTRAINT \"SharedItem_projectId_fkey\" FOREIGN KEY (\"projectId\") REFERENCES \"SharedProject\" (\"id\") ON DELETE CASCADE ON UPDATE CASCADE\n)",
  "CREATE TABLE IF NOT EXISTS \"SharedComment\" (\n    \"id\" TEXT NOT NULL PRIMARY KEY,\n    \"projectId\" TEXT NOT NULL,\n    \"userId\" TEXT NOT NULL,\n    \"body\" TEXT NOT NULL,\n    \"link\" TEXT,\n    \"createdAt\" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,\n    CONSTRAINT \"SharedComment_projectId_fkey\" FOREIGN KEY (\"projectId\") REFERENCES \"SharedProject\" (\"id\") ON DELETE CASCADE ON UPDATE CASCADE\n)",
  "CREATE TABLE IF NOT EXISTS \"SharedSetting\" (\n    \"userId\" TEXT NOT NULL PRIMARY KEY,\n    \"searchable\" BOOLEAN NOT NULL DEFAULT true,\n    \"updatedAt\" DATETIME NOT NULL\n)",
  "CREATE INDEX IF NOT EXISTS \"SharedProject_ownerId_idx\" ON \"SharedProject\"(\"ownerId\")",
  "CREATE INDEX IF NOT EXISTS \"SharedMember_userId_idx\" ON \"SharedMember\"(\"userId\")",
  "CREATE UNIQUE INDEX IF NOT EXISTS \"SharedMember_projectId_userId_key\" ON \"SharedMember\"(\"projectId\", \"userId\")",
  "CREATE INDEX IF NOT EXISTS \"SharedItem_projectId_idx\" ON \"SharedItem\"(\"projectId\")",
  "CREATE INDEX IF NOT EXISTS \"SharedItem_assigneeId_idx\" ON \"SharedItem\"(\"assigneeId\")",
  "CREATE INDEX IF NOT EXISTS \"SharedComment_projectId_createdAt_idx\" ON \"SharedComment\"(\"projectId\", \"createdAt\")",
];

let probe: { at: number; ok: boolean } | null = null;
let tried = false;

/** Creates the shared tables if they are missing. Safe to run many times. */
export async function ensureSharedTables(): Promise<void> {
  const sqlite = (process.env.DATABASE_URL ?? "").startsWith("file:");
  for (const statement of sqlite ? SQLITE_SQL : POSTGRES_SQL) await prisma.$executeRawUnsafe(statement);
}

/** Whether the tables exist; creates them once per server if missing. */
export async function sharedTablesReady(): Promise<boolean> {
  if (probe && (probe.ok || Date.now() - probe.at < 60_000)) return probe.ok;
  const check = async () => {
    await prisma.sharedProject.findFirst({ select: { id: true } });
    await prisma.sharedSetting.findFirst({ select: { userId: true } });
  };
  try {
    await check();
    probe = { at: Date.now(), ok: true };
  } catch {
    let ok = false;
    if (!tried) {
      tried = true;
      try { await ensureSharedTables(); await check(); ok = true; } catch { /* stays off */ }
    }
    probe = { at: Date.now(), ok };
  }
  return probe.ok;
}
