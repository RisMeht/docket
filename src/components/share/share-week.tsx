"use client";

import { useEffect, useRef, useState } from "react";
import useSWR from "swr";
import { DateTime } from "luxon";
import { toast } from "sonner";
import { Copy, Download, Share } from "@/components/icons";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { useAssignments } from "@/lib/hooks";
import { useRewards } from "@/lib/use-rewards";
import { fetcher } from "@/lib/types";

/*
 * "Share my week": a picture of your week (what's due, what's done, your
 * streak) sized for TikTok and Instagram, with your invite link on it. It's
 * drawn right here in the browser, so it costs the server nothing, and you
 * see exactly what you're sharing first (assignment names can be hidden).
 * Every shared picture is an invite: friends who join through the link
 * earn you both gems.
 */

const W = 1080;
const H = 1350;

type Row = { title: string; course: string; color: string; when: string; done: boolean };

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function fit(ctx: CanvasRenderingContext2D, text: string, max: number) {
  if (ctx.measureText(text).width <= max) return text;
  let t = text;
  while (t.length > 1 && ctx.measureText(`${t}…`).width > max) t = t.slice(0, -1);
  return `${t.trimEnd()}…`;
}

function draw(canvas: HTMLCanvasElement, { rows, due, done, streak, link, accent, range }: { rows: Row[]; due: number; done: number; streak: number; link: string; accent: string; range: string }) {
  const ctx = canvas.getContext("2d")!;
  canvas.width = W;
  canvas.height = H;
  const font = (weight: number, size: number) => `${weight} ${size}px ui-sans-serif, -apple-system, "SF Pro Display", "Inter", system-ui, sans-serif`;

  // A soft sky in the accent color.
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, accent);
  bg.addColorStop(1, "#0f172a");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  const glow = ctx.createRadialGradient(W * 0.8, H * 0.12, 40, W * 0.8, H * 0.12, 700);
  glow.addColorStop(0, "rgba(255,255,255,0.35)");
  glow.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  // Logo and heading.
  roundRect(ctx, 80, 84, 76, 76, 20);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 9;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(100, 123);
  ctx.lineTo(113, 137);
  ctx.lineTo(137, 106);
  ctx.stroke();
  ctx.fillStyle = "#ffffff";
  ctx.font = font(700, 44);
  ctx.fillText("Docket", 178, 136);

  ctx.font = font(700, 92);
  ctx.fillText("My week", 80, 300);
  ctx.font = font(500, 38);
  ctx.fillStyle = "rgba(255,255,255,0.78)";
  ctx.fillText(range, 82, 356);

  // Three numbers.
  const stats: [string, string][] = [[String(due), "due this week"], [String(done), "done"], [streak > 0 ? `${streak}🔥` : "0", "day streak"]];
  stats.forEach(([n, label], i) => {
    const x = 80 + i * 316;
    roundRect(ctx, x, 410, 288, 168, 36);
    ctx.fillStyle = "rgba(255,255,255,0.16)";
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.font = font(700, 76);
    ctx.fillText(n, x + 32, 500);
    ctx.font = font(500, 30);
    ctx.fillStyle = "rgba(255,255,255,0.8)";
    ctx.fillText(label, x + 34, 548);
  });

  // The list.
  roundRect(ctx, 80, 620, W - 160, 560, 44);
  ctx.fillStyle = "rgba(255,255,255,0.94)";
  ctx.fill();
  if (!rows.length) {
    ctx.fillStyle = "#334155";
    ctx.font = font(600, 40);
    ctx.fillText("Nothing due. A clear week.", 130, 900);
  }
  rows.slice(0, 6).forEach((r, i) => {
    const y = 700 + i * 82;
    ctx.beginPath();
    ctx.arc(140, y - 12, 15, 0, Math.PI * 2);
    if (r.done) {
      ctx.fillStyle = "#16a34a";
      ctx.fill();
    } else {
      ctx.lineWidth = 5;
      ctx.strokeStyle = r.color;
      ctx.stroke();
    }
    ctx.fillStyle = r.done ? "#94a3b8" : "#0f172a";
    ctx.font = font(600, 36);
    ctx.fillText(fit(ctx, r.title, 560), 180, y);
    ctx.fillStyle = "#64748b";
    ctx.font = font(500, 28);
    const when = fit(ctx, r.when, 220);
    ctx.fillText(when, W - 130 - ctx.measureText(when).width, y);
    ctx.fillStyle = r.color;
    ctx.font = font(600, 24);
    ctx.fillText(fit(ctx, r.course, 560), 180, y + 32);
  });

  // The invite.
  ctx.fillStyle = "#ffffff";
  ctx.font = font(700, 40);
  ctx.fillText("Free planner for Canvas", 80, 1252);
  ctx.font = font(500, 34);
  ctx.fillStyle = "rgba(255,255,255,0.82)";
  ctx.fillText(link.replace(/^https?:\/\//, ""), 80, 1302);
}

export function ShareWeekButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)} aria-label="Share my week" title="Share my week" className="glass-control flex size-9 items-center justify-center rounded-full text-foreground-muted transition-colors hover:text-foreground">
        <Share className="size-4" />
      </button>
      <ShareWeekDialog open={open} onOpenChange={setOpen} />
    </>
  );
}

export function ShareWeekDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const { assignments, timezone } = useAssignments();
  const rewards = useRewards();
  const { data: invite } = useSWR<{ link: string }>(open ? "/api/referrals" : null, fetcher);
  const [hideNames, setHideNames] = useState(false);
  const [busy, setBusy] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const tz = timezone ?? "America/New_York";
  const link = invite?.link ?? "https://docketplanner.me";

  useEffect(() => {
    if (!open || !canvasRef.current) return;
    const now = DateTime.now().setZone(tz);
    const start = now.startOf("week");
    const end = start.plus({ days: 7 });
    const week = assignments.filter((a) => a.dueAt && DateTime.fromISO(a.dueAt) >= start && DateTime.fromISO(a.dueAt) < end);
    const done = week.filter((a) => a.status === "completed").length;
    const rows: Row[] = [...week]
      .sort((a, b) => Number(a.status === "completed") - Number(b.status === "completed") || (a.dueAt ?? "").localeCompare(b.dueAt ?? ""))
      .map((a) => {
        const course = a.course.courseCode ?? a.course.name;
        return { title: hideNames ? course : a.name, course: hideNames ? "" : course, color: a.course.color, when: DateTime.fromISO(a.dueAt!).setZone(tz).toFormat("ccc h:mm a"), done: a.status === "completed" };
      });
    const accent = getComputedStyle(document.documentElement).getPropertyValue("--accent").trim() || "#2383e2";
    void document.fonts?.ready.then(() =>
      canvasRef.current && draw(canvasRef.current, { rows, due: week.length - done, done, streak: rewards.progress?.streak ?? 0, link, accent, range: `${start.toFormat("LLL d")} – ${end.minus({ days: 1 }).toFormat("LLL d")}` })
    );
  }, [open, assignments, hideNames, link, tz, rewards.progress?.streak]);

  const blob = () => new Promise<Blob | null>((resolve) => canvasRef.current?.toBlob(resolve, "image/png") ?? resolve(null));

  async function share() {
    setBusy(true);
    try {
      const b = await blob();
      if (!b) throw new Error();
      const file = new File([b], "my-docket-week.png", { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], text: `My week, planned in Docket. Try it free: ${link}` });
      } else {
        await download();
        await navigator.clipboard.writeText(link).catch(() => {});
        toast.success("Picture saved and your invite link copied");
      }
    } catch (err) {
      if (!(err instanceof DOMException && err.name === "AbortError")) toast.error("Couldn't share that. Try saving it instead.");
    } finally {
      setBusy(false);
    }
  }

  async function download() {
    const b = await blob();
    if (!b) return;
    const url = URL.createObjectURL(b);
    const a = document.createElement("a");
    a.href = url;
    a.download = "my-docket-week.png";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Share my week</DialogTitle>
        </DialogHeader>
        <p className="-mt-1 text-[13px] text-foreground-muted">Post it anywhere. Friends who join with your link get you both gems.</p>
        <canvas ref={canvasRef} className="mx-auto mt-2 aspect-[4/5] w-full max-w-[300px] rounded-[18px] shadow-[var(--shadow-md)]" />
        <label className="mt-2 flex items-center justify-between gap-3 text-[14px] text-foreground">
          Hide assignment names
          <Switch checked={hideNames} onCheckedChange={setHideNames} aria-label="Hide assignment names" />
        </label>
        <div className="mt-2 flex flex-wrap gap-2">
          <button onClick={() => void share()} disabled={busy} className="glass-tint flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full px-4 text-[14px] font-semibold text-accent-foreground disabled:opacity-60">
            <Share className="size-4" /> Share
          </button>
          <button onClick={() => void download()} className="glass-control flex h-10 items-center gap-1.5 rounded-full px-4 text-[14px] font-semibold text-foreground">
            <Download className="size-4" /> Save
          </button>
          <button onClick={() => void navigator.clipboard.writeText(link).then(() => toast.success("Invite link copied"))} className="glass-control flex h-10 items-center gap-1.5 rounded-full px-4 text-[14px] font-semibold text-foreground">
            <Copy className="size-4" /> Link
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
