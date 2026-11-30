import { prisma } from "@/lib/prisma";
import { adminTablesReady } from "@/lib/admin-tables";
import { ADMIN_PREFS_KEY, DEFAULT_PREFS, normalizePrefs, type AdminPrefs } from "@/lib/admin-prefs";

export async function readAdminPrefs(): Promise<AdminPrefs> {
  if (!(await adminTablesReady())) return DEFAULT_PREFS;
  const row = await prisma.siteFlag.findUnique({ where: { key: ADMIN_PREFS_KEY } });
  if (!row) return DEFAULT_PREFS;
  try {
    return normalizePrefs(JSON.parse(row.value));
  } catch {
    return DEFAULT_PREFS;
  }
}
