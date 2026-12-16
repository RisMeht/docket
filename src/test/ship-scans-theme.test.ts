import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { ensureTables } from "@/lib/ensure-tables";
import { THEME_INIT_SCRIPT } from "@/components/theme-provider";
import { prisma } from "@/lib/prisma";
import { deleteAllScanBackups, beginScanBackup, putScanChunk, listScanBackups } from "@/lib/scan-backup-server";

describe("tables created at runtime", () => {
  it("tries again when another instance wins the CREATE race", async () => {
    let calls = 0;
    const ready = ensureTables("t", ["A", "B"], async () => {
      if (++calls === 1) throw new Error('duplicate key value violates unique constraint "pg_type_typname_nsp_index"');
    });
    await expect(ready()).resolves.toBe(true);
    expect(calls).toBe(3);
  });
  it("runs once for requests that arrive together", async () => {
    const run = vi.fn(async () => {});
    const ready = ensureTables("t", ["A"], run);
    await Promise.all([ready(), ready(), ready()]);
    expect(run).toHaveBeenCalledTimes(1);
  });
  it("only ever creates, with IF NOT EXISTS", () => {
    for (const f of ["src/lib/scan-backup-server.ts", "src/lib/client-reports-server.ts"]) {
      const src = readFileSync(f, "utf8");
      expect(src.match(/CREATE (TABLE|INDEX)(?! IF NOT EXISTS)/), f).toBeNull();
      expect(src, f).not.toMatch(/DROP |ALTER |TRUNCATE /);
    }
  });
});

describe("a student's scans", () => {
  it("are all deleted by account deletion, and nobody else's", async () => {
    const run = crypto.randomUUID();
    const [me, other] = [`del-me-${run}`, `keep-${run}`];
    const ids = [crypto.randomUUID(), crypto.randomUUID(), crypto.randomUUID()];
    for (const [i, owner] of [me, me, other].entries()) {
      await beginScanBackup(owner, { id: ids[i], name: "x", pages: 1, size: 3 });
      await putScanChunk(owner, ids[i], 0, "YWJj");
    }
    await deleteAllScanBackups(me);
    expect(await listScanBackups(me)).toEqual([]);
    expect(await listScanBackups(other)).toHaveLength(1);
    const chunks = await prisma.$queryRawUnsafe<{ scanId: string }[]>(`SELECT "scanId" FROM "ScanChunk" WHERE "scanId" IN (?, ?, ?)`, ...ids);
    expect(chunks.map((c) => c.scanId)).toEqual([ids[2]]);
    await deleteAllScanBackups(other);
  });
  it("go with every way an account can be deleted", () => {
    for (const f of ["src/app/api/user/route.ts", "src/app/api/admin/users/[id]/route.ts", "src/app/api/workspaces/[id]/route.ts"])
      expect(readFileSync(f, "utf8"), f).toContain("await deleteAllScanBackups(id);");
  });
  it("are closed to shared-workspace viewers", () => {
    for (const f of ["src/app/api/scans/route.ts", "src/app/api/scans/[id]/route.ts", "src/app/api/scans/[id]/chunk/[idx]/route.ts"]) {
      const src = readFileSync(f, "utf8");
      expect(src, f).toContain("requireScanOwner()");
      expect(src, f).not.toContain("requireUser");
    }
  });
});

describe("theme before first paint", () => {
  const paint = (cookie: string, saved: Record<string, string>, deviceDark: boolean) => {
    const attrs: Record<string, string> = {};
    const root = { dataset: {}, setAttribute: (k: string, v: string) => { attrs[k] = v; }, style: { setProperty() {}, removeProperty() {} } };
    runInNewContext(THEME_INIT_SCRIPT, {
      navigator: { hardwareConcurrency: 8 }, location: { pathname: "/today" },
      matchMedia: () => ({ matches: deviceDark }),
      localStorage: { getItem: (k: string) => saved[k] ?? null, setItem() {} },
      document: { cookie, documentElement: root, createElement: () => ({ setAttribute() {} }), head: { appendChild() {} } },
    });
    return attrs["data-theme"];
  };
  it("uses the account's choice on a new device", () => {
    expect(paint("docket_look=dark", {}, false)).toBe("dark");
    expect(paint("a=1; docket_look=light", {}, true)).toBe("light");
  });
  it("follows the device for auto or no cookie", () => {
    expect(paint("docket_look=auto", {}, true)).toBe("dark");
    expect(paint("", {}, false)).toBe("light");
  });
  it("never overrides a look already saved on the device", () => {
    expect(paint("docket_look=dark", { "docket-theme": "light" }, true)).toBe("light");
  });
});
