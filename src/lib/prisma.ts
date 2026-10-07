import { PrismaClient } from "@prisma/client";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaPg } from "@prisma/adapter-pg";
import { ensureTaskColumns } from "@/lib/task-columns";

declare global {
  // eslint-disable-next-line no-var
  var __prisma: PrismaClient | undefined;
}

function createClient(): PrismaClient {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error("DATABASE_URL is not set");
  }

  if (url.startsWith("file:")) {
    // Local development / tests: embedded SQLite, no external service needed.
    const adapter = new PrismaBetterSqlite3({ url: url.replace(/^file:/, "") });
    return new PrismaClient({ adapter });
  }

  // Production: any standard Postgres connection string (Neon, Vercel
  // Postgres, Supabase, RDS, etc).
  const adapter = new PrismaPg({ connectionString: url });
  return new PrismaClient({ adapter });
}

function getClient(): PrismaClient {
  if (!global.__prisma) {
    const base = createClient();
    // New Task columns are created on demand before the first Task query
    // (see src/lib/task-columns.ts).
    global.__prisma = base.$extends({
      query: {
        task: {
          async $allOperations({ args, query }) {
            await ensureTaskColumns(base);
            return query(args);
          },
        },
      },
    }) as unknown as PrismaClient;
  }
  return global.__prisma;
}

/**
 * Lazily instantiated: merely importing this module must not touch
 * process.env or construct a client. Next.js's build-time "collecting page
 * data" step imports every route module to inspect its exports, in an
 * environment where DATABASE_URL isn't necessarily set yet — eager
 * construction there crashed the build. Nothing here runs until a request
 * handler actually touches `prisma.<model>`.
 */
export const prisma: PrismaClient = new Proxy({} as PrismaClient, {
  get(_target, prop, receiver) {
    return Reflect.get(getClient(), prop, receiver);
  },
});
