import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin";
import { handleApiError } from "@/lib/api-helpers";
import { adminTablesReady } from "@/lib/admin-tables";

// Rough OpenRouter prices per million tokens for the assistant's model
// (gemini-2.5-flash): input / output. Only for the estimate on screen.
const PRICE_IN = 0.3;
const PRICE_OUT = 2.5;

export async function GET() {
  try {
    await requireAdmin();
    if (!(await adminTablesReady())) return NextResponse.json({ days: [], top: [], totals: null });
    const from = new Date(Date.now() - 30 * 86400_000).toISOString().slice(0, 10);
    const rows = await prisma.aiUsage.findMany({ where: { day: { gte: from } } });
    const users = await prisma.user.findMany({ where: { id: { in: [...new Set(rows.map((r) => r.userId))] } }, select: { id: true, name: true, email: true } });
    const days = Array.from({ length: 30 }, (_, i) => {
      const day = new Date(Date.now() - (29 - i) * 86400_000).toISOString().slice(0, 10);
      const r = rows.filter((x) => x.day === day);
      return { day, requests: r.reduce((a, x) => a + x.requests, 0), tokens: r.reduce((a, x) => a + x.tokensIn + x.tokensOut, 0) };
    });
    const cost = (tin: number, tout: number) => (tin * PRICE_IN + tout * PRICE_OUT) / 1_000_000;
    const top = users
      .map((u) => {
        const r = rows.filter((x) => x.userId === u.id);
        const tin = r.reduce((a, x) => a + x.tokensIn, 0);
        const tout = r.reduce((a, x) => a + x.tokensOut, 0);
        return { ...u, requests: r.reduce((a, x) => a + x.requests, 0), tokens: tin + tout, cost: cost(tin, tout) };
      })
      .sort((a, b) => b.cost - a.cost);
    const tin = rows.reduce((a, x) => a + x.tokensIn, 0);
    const tout = rows.reduce((a, x) => a + x.tokensOut, 0);
    return NextResponse.json({ days, top, totals: { requests: rows.reduce((a, x) => a + x.requests, 0), tokensIn: tin, tokensOut: tout, cost: cost(tin, tout) } });
  } catch (err) {
    return handleApiError(err);
  }
}
