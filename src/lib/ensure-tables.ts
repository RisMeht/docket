import { prisma } from "@/lib/prisma";

/*
 * Runs a set of CREATE … IF NOT EXISTS statements once per server instance.
 * On Postgres IF NOT EXISTS is not atomic: two instances creating the same
 * table at the same moment can leave one with "duplicate key value violates
 * unique constraint pg_type_typname_nsp_index" (or "already exists"). The
 * winner has committed by the time the loser sees that, so trying again
 * succeeds. Only for additive statements that are safe to repeat.
 */
export function ensureTables(label: string, statements: string[], run: (sql: string) => Promise<unknown> = (s) => prisma.$executeRawUnsafe(s)): () => Promise<boolean> {
  let ready: Promise<boolean> | null = null;
  return () => {
    ready ??= (async () => {
      for (let attempt = 1; ; attempt++) {
        try {
          for (const s of statements) await run(s);
          return true;
        } catch (err) {
          if (attempt >= 4) {
            console.error(label, err);
            ready = null;
            return false;
          }
          await new Promise((r) => setTimeout(r, attempt * 150 + Math.random() * 150));
        }
      }
    })();
    return ready;
  };
}
