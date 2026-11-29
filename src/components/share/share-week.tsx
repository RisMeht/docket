"use client";

import { isThemeId, themeAsset } from "@/lib/theme-catalog";
import { useEffect, useRef, useState } from "react";
import useSWR from "swr";
import { DateTime } from "luxon";
import { toast } from "sonner";
import { Copy, Download, Share } from "@/components/icons";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { useAssignments, useCourses } from "@/lib/hooks";
import { useRewards } from "@/lib/use-rewards";
import { fetcher } from "@/lib/types";
import { SlidingSegment } from "@/components/ui/sliding-segment";
import { cn } from "@/lib/utils";
import { useInviteGems } from "@/lib/use-invite-gems";

/*
 * "Share my week": a picture of your week sized for TikTok and Instagram,
 * on your own Docket background, with a ring for how much is done, your
 * streak and your invite link. Drawn here in the browser (no server cost),
 * and you see exactly what you share first; "Hide assignment names" shows
 * each class's count instead. Every shared picture is an invite: friends
 * who join through the link earn you both gems.
 */

const W = 1080;
// 1350 for a post (4:5), 1920 for a story (9:16). Set at the start of each draw.
let H = 1350;
type Style = "week" | "stats";
type Size = "post" | "story";

type Row = { title: string; sub: string; color: string; when: string; done: boolean };
type Card = { rows: Row[]; total: number; done: number; streak: number; link: string; range: string; scene: string | null; dark: boolean; busiest: string | null; classes: number; tasksDone: number };

const font = (weight: number, size: number) => `${weight} ${size}px ui-sans-serif, -apple-system, "SF Pro Display", "Inter", system-ui, sans-serif`;

function fit(ctx: CanvasRenderingContext2D, text: string, max: number) {
  if (ctx.measureText(text).width <= max) return text;
  let t = text;
  while (t.length > 1 && ctx.measureText(`${t}…`).width > max) t = t.slice(0, -1);
  return `${t.trimEnd()}…`;
}

function loadImage(src: string) {
  return new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

// Your current background, as a picture (tall version when there is one).
async function sceneImage(scene: string | null, dark: boolean) {
  if (!scene || scene === "custom" || scene === "classic") return null;
  const mode = dark ? "dark" : "light";
  if (isThemeId(scene)) return loadImage(themeAsset(scene, mode));
  for (const name of [`${scene}-${mode}-tall.webp`, `${scene}-${mode}.svg`, `${scene}-${mode}.webp`]) {
    const img = await loadImage(`/scenes/${name}`);
    if (img) return img;
  }
  return null;
}

function cover(ctx: CanvasRenderingContext2D, img: HTMLImageElement) {
  const s = Math.max(W / img.width, H / img.height);
  const w = img.width * s, h = img.height * s;
  ctx.drawImage(img, (W - w) / 2, (H - h) / 2, w, h);
}

/** A frosted panel: the background blurred inside it where the browser can. */
function glass(ctx: CanvasRenderingContext2D, bg: HTMLImageElement | null, x: number, y: number, w: number, h: number, r: number, tint: string) {
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.clip();
  if (bg && "filter" in ctx) {
    ctx.filter = "blur(36px) saturate(140%)";
    cover(ctx, bg);
    ctx.filter = "none";
  }
  ctx.fillStyle = tint;
  ctx.fillRect(x, y, w, h);
  ctx.restore();
  ctx.beginPath();
  ctx.roundRect(x + 1, y + 1, w - 2, h - 2, r);
  ctx.strokeStyle = "rgba(255,255,255,0.45)";
  ctx.lineWidth = 2;
  ctx.stroke();
}

async function draw(canvas: HTMLCanvasElement, card: Card, accent: string, style: Style, size: Size) {
  H = size === "story" ? 1920 : 1350;
  if (style === "stats") return drawStats(canvas, card, accent);
  const ctx = canvas.getContext("2d")!;
  canvas.width = W;
  canvas.height = H;
  const bg = await sceneImage(card.scene, card.dark);

  // Background: your scene, or a sky in your accent color.
  if (bg) cover(ctx, bg);
  else {
    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, accent);
    g.addColorStop(1, "#0b1020");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }
  // A soft shade top and bottom so white text always reads.
  const shade = ctx.createLinearGradient(0, 0, 0, H);
  shade.addColorStop(0, "rgba(0,0,0,0.42)");
  shade.addColorStop(0.35, "rgba(0,0,0,0.08)");
  shade.addColorStop(0.7, "rgba(0,0,0,0.12)");
  shade.addColorStop(1, "rgba(0,0,0,0.55)");
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, W, H);

  // Brand.
  ctx.beginPath();
  ctx.roundRect(80, 80, 64, 64, 18);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 8;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(97, 113);
  ctx.lineTo(108, 125);
  ctx.lineTo(128, 99);
  ctx.stroke();
  ctx.fillStyle = "#ffffff";
  ctx.font = font(700, 40);
  ctx.fillText("Docket", 162, 125);
  ctx.font = font(500, 32);
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  const range = card.range;
  ctx.fillText(range, W - 80 - ctx.measureText(range).width, 124);

  // The ring: how much of the week is done.
  const cx = 230, cy = 360, r = 120;
  const pct = card.total ? card.done / card.total : 1;
  ctx.lineCap = "round";
  ctx.lineWidth = 30;
  ctx.strokeStyle = "rgba(255,255,255,0.25)";
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0.001, pct));
  ctx.stroke();
  ctx.fillStyle = "#ffffff";
  ctx.font = font(700, 76);
  const pctText = `${Math.round(pct * 100)}%`;
  ctx.fillText(pctText, cx - ctx.measureText(pctText).width / 2, cy + 18);
  ctx.font = font(500, 26);
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  ctx.fillText("done", cx - ctx.measureText("done").width / 2, cy + 56);

  // The headline beside it.
  const left = card.total - card.done;
  ctx.fillStyle = "#ffffff";
  ctx.font = font(700, 70);
  const headline = card.total === 0 ? "A clear week" : left === 0 ? "All caught up" : `${left} to go`;
  ctx.fillText(headline, 420, 330);
  ctx.font = font(500, 34);
  ctx.fillStyle = "rgba(255,255,255,0.88)";
  ctx.fillText(card.total ? `${card.done} of ${card.total} done this week` : "Nothing due this week", 422, 384);
  if (card.streak > 0) {
    ctx.font = font(700, 30);
    const chip = `🔥 ${card.streak} day streak`;
    const cw = ctx.measureText(chip).width + 44;
    glass(ctx, bg, 420, 418, cw, 58, 29, "rgba(255,255,255,0.22)");
    ctx.fillStyle = "#ffffff";
    ctx.fillText(chip, 442, 458);
  }

  // The list, on frosted glass.
  const top = 560, rowH = 92, shown = card.rows.slice(0, 6);
  const panelH = Math.max(1, shown.length) * rowH + 48;
  glass(ctx, bg, 64, top, W - 128, panelH, 44, "rgba(255,255,255,0.78)");
  if (!shown.length) {
    ctx.fillStyle = "#334155";
    ctx.font = font(600, 38);
    ctx.fillText("Nothing due. Enjoy it.", 120, top + 82);
  }
  shown.forEach((row, i) => {
    const y = top + 24 + i * rowH;
    if (i > 0) {
      ctx.fillStyle = "rgba(15,23,42,0.07)";
      ctx.fillRect(120, y, W - 240, 2);
    }
    const mid = y + rowH / 2;
    // Check circle: filled with a tick when done, the class color when not.
    ctx.beginPath();
    ctx.arc(130, mid, 20, 0, Math.PI * 2);
    if (row.done) {
      ctx.fillStyle = "#16a34a";
      ctx.fill();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(120, mid);
      ctx.lineTo(127, mid + 8);
      ctx.lineTo(141, mid - 8);
      ctx.stroke();
    } else {
      ctx.lineWidth = 5;
      ctx.strokeStyle = row.color;
      ctx.stroke();
    }
    ctx.fillStyle = row.done ? "rgba(15,23,42,0.45)" : "#0f172a";
    ctx.font = font(650, 34);
    const title = fit(ctx, row.title, 560);
    ctx.fillText(title, 176, mid - 4);
    if (row.done) {
      const tw = ctx.measureText(title).width;
      ctx.fillRect(176, mid - 15, tw, 3);
    }
    ctx.font = font(600, 24);
    ctx.fillStyle = row.color;
    ctx.fillText(fit(ctx, row.sub, 560), 176, mid + 28);
    ctx.font = font(600, 26);
    ctx.fillStyle = "rgba(15,23,42,0.55)";
    const when = fit(ctx, row.when, 200);
    ctx.fillText(when, W - 120 - ctx.measureText(when).width, mid + 8);
  });
  // The invite, as a glass pill at the bottom.
  glass(ctx, bg, 64, H - 170, W - 128, 106, 53, "rgba(255,255,255,0.2)");
  ctx.fillStyle = "#ffffff";
  ctx.font = font(700, 34);
  ctx.fillText("Free planner for Canvas", 112, H - 112);
  ctx.font = font(500, 28);
  ctx.fillStyle = "rgba(255,255,255,0.88)";
  ctx.fillText(card.link.replace(/^https?:\/\//, ""), 112, H - 76);
  ctx.font = font(700, 30);
  ctx.fillStyle = "#ffffff";
  const join = "Join free →";
  ctx.fillText(join, W - 112 - ctx.measureText(join).width, H - 94);
}

/** The poster: one huge number, a ring, and three stats. Made for stories. */
async function drawStats(canvas: HTMLCanvasElement, card: Card, accent: string) {
  const ctx = canvas.getContext("2d")!;
  canvas.width = W;
  canvas.height = H;
  const bg = await sceneImage(card.scene, card.dark);
  if (bg) cover(ctx, bg);
  else {
    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, accent);
    g.addColorStop(1, "#0b1020");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }
  const shade = ctx.createLinearGradient(0, 0, 0, H);
  shade.addColorStop(0, "rgba(0,0,0,0.5)");
  shade.addColorStop(0.5, "rgba(0,0,0,0.25)");
  shade.addColorStop(1, "rgba(0,0,0,0.65)");
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, W, H);
  const mid = W / 2;
  const centered = (text: string, y: number) => ctx.fillText(text, mid - ctx.measureText(text).width / 2, y);

  // Brand, centered.
  ctx.fillStyle = "#ffffff";
  ctx.font = font(700, 42);
  centered("Docket", H * 0.09);
  ctx.font = font(600, 30);
  ctx.fillStyle = "rgba(255,255,255,0.75)";
  centered(`MY WEEK · ${card.range.toUpperCase()}`, H * 0.09 + 54);

  // The big number inside a ring.
  const cy = H * 0.36;
  const r = Math.min(300, H * 0.17);
  const pct = card.total ? card.done / card.total : 0;
  ctx.lineCap = "round";
  ctx.lineWidth = 34;
  ctx.strokeStyle = "rgba(255,255,255,0.18)";
  ctx.beginPath();
  ctx.arc(mid, cy, r, 0, Math.PI * 2);
  ctx.stroke();
  if (pct > 0) {
    ctx.strokeStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(mid, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pct);
    ctx.stroke();
  }
  ctx.fillStyle = "#ffffff";
  ctx.font = font(800, r * 0.95);
  centered(String(card.done + card.tasksDone), cy + r * 0.32);
  ctx.font = font(600, 40);
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  centered("things done this week", cy + r + 90);

  // Three stats on glass.
  const stats = [
    { big: card.streak ? `${card.streak}` : "0", small: card.streak === 1 ? "day streak" : "day streak" },
    { big: card.total ? `${Math.round(pct * 100)}%` : "–", small: "of schoolwork" },
    { big: card.busiest ?? "–", small: "busiest day" },
  ];
  const top = cy + r + 170;
  const gap = 24;
  const w = (W - 160 - gap * 2) / 3;
  stats.forEach((st, i) => {
    const x = 80 + i * (w + gap);
    glass(ctx, bg, x, top, w, 220, 36, "rgba(10,14,24,0.38)");
    ctx.fillStyle = "#ffffff";
    ctx.font = font(800, 76);
    const t = fit(ctx, st.big, w - 40);
    ctx.fillText(t, x + w / 2 - ctx.measureText(t).width / 2, top + 118);
    ctx.font = font(600, 28);
    ctx.fillStyle = "rgba(255,255,255,0.8)";
    ctx.fillText(st.small, x + w / 2 - ctx.measureText(st.small).width / 2, top + 168);
  });

  // Footer: what Docket is, and the link.
  ctx.fillStyle = "#ffffff";
  ctx.font = font(700, 38);
  centered("Free planner for Canvas", H - 150);
  ctx.font = font(600, 32);
  ctx.fillStyle = "rgba(255,255,255,0.8)";
  centered(card.link.replace(/^https?:\/\//, ""), H - 100);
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
  const inviteGems = useInviteGems().gems;
  const { assignments, timezone } = useAssignments();
  const { courses } = useCourses();
  const rewards = useRewards();
  const { data: invite } = useSWR<{ link: string }>(open ? "/api/referrals" : null, fetcher);
  const [hideNames, setHideNames] = useState(false);
  const [style, setStyle] = useState<Style>("week");
  const [size, setSize] = useState<Size>("post");
  const [ready, setReady] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  // The finished picture, made ahead of time: sharing has to start right
  // in the click, or the browser refuses it.
  const file = useRef<File | null>(null);
  const tz = timezone ?? "America/New_York";
  const link = invite?.link ?? "https://docketplanner.me";

  useEffect(() => {
    if (!open || !canvasRef.current) return;
    setReady(false);
    file.current = null;
    const now = DateTime.now().setZone(tz);
    const start = now.startOf("week");
    const end = start.plus({ days: 7 });
    const label = new Map(courses.map((c) => [c.id, c.badgeLabel || c.courseCode || c.name]));
    const short = (a: (typeof assignments)[number]) => label.get(a.courseId) ?? a.course.courseCode ?? a.course.name;
    const week = assignments.filter((a) => a.dueAt && DateTime.fromISO(a.dueAt) >= start && DateTime.fromISO(a.dueAt) < end);
    const isDone = (a: (typeof assignments)[number]) => a.status === "completed" || a.status === "excused";
    const done = week.filter(isDone).length;
    let rows: Row[];
    if (hideNames) {
      // One line per class: how much is done there, no titles.
      const byClass = new Map<string, { color: string; done: number; total: number; next: string | null }>();
      for (const a of week) {
        const k = short(a);
        const c = byClass.get(k) ?? { color: a.course.color, done: 0, total: 0, next: null };
        c.total++;
        if (isDone(a)) c.done++;
        else if (!c.next || a.dueAt! < c.next) c.next = a.dueAt!;
        byClass.set(k, c);
      }
      rows = [...byClass.entries()]
        .sort((a, b) => Number(a[1].done === a[1].total) - Number(b[1].done === b[1].total) || b[1].total - a[1].total)
        .map(([name, c]) => ({ title: name, sub: c.done === c.total ? `All ${c.total} done` : `${c.done} of ${c.total} done`, color: c.color, when: c.next ? DateTime.fromISO(c.next).setZone(tz).toFormat("ccc") : "Done", done: c.done === c.total }));
    } else {
      rows = [...week]
        .sort((a, b) => Number(isDone(a)) - Number(isDone(b)) || (a.dueAt ?? "").localeCompare(b.dueAt ?? ""))
        .map((a) => ({ title: a.name, sub: short(a), color: a.course.color, when: DateTime.fromISO(a.dueAt!).setZone(tz).toFormat("ccc h:mm a"), done: isDone(a) }));
    }
    const root = document.documentElement;
    const accent = getComputedStyle(root).getPropertyValue("--accent").trim() || "#2383e2";
    const perDay = new Map<string, number>();
    for (const a of week) { const d = DateTime.fromISO(a.dueAt!).setZone(tz).toFormat("ccc"); perDay.set(d, (perDay.get(d) ?? 0) + 1); }
    const busiest = [...perDay.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
    const card: Card = { rows, total: week.length, done, streak: rewards.progress?.streak ?? 0, link, range: `${start.toFormat("LLL d")} – ${end.minus({ days: 1 }).toFormat("LLL d")}`, scene: root.getAttribute("data-scene"), dark: root.getAttribute("data-theme") === "dark", busiest, classes: new Set(week.map((a) => a.courseId)).size, tasksDone: 0 };
    let cancelled = false;
    void (async () => {
      await document.fonts?.ready;
      if (cancelled || !canvasRef.current) return;
      await draw(canvasRef.current, card, accent, style, size);
      canvasRef.current.toBlob((b) => {
        if (cancelled || !b) return;
        file.current = new File([b], "my-docket-week.png", { type: "image/png" });
        setReady(true);
      }, "image/png");
    })();
    return () => {
      cancelled = true;
    };
  }, [open, assignments, courses, hideNames, link, tz, rewards.progress?.streak, style, size]);

  function download() {
    if (!file.current) return;
    const url = URL.createObjectURL(file.current);
    const a = document.createElement("a");
    a.href = url;
    a.download = "my-docket-week.png";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }

  function share() {
    const f = file.current;
    if (!f) return;
    const fallback = () => {
      download();
      void navigator.clipboard.writeText(link).catch(() => {});
      toast.success("Picture saved and your invite link copied. Post it anywhere.");
    };
    // Called straight from the click, so the browser lets it open.
    if (!navigator.canShare?.({ files: [f] })) return fallback();
    navigator.share({ files: [f], text: `My week, planned in Docket. Try it free: ${link}` }).catch((err) => {
      if (!(err instanceof DOMException && err.name === "AbortError")) fallback();
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Share my week</DialogTitle>
        </DialogHeader>
        <p className="-mt-1 text-[13px] text-foreground-muted">Post it anywhere. Friends who join with your link get you both {inviteGems} gems.</p>
        <div className="mt-1 grid grid-cols-2 gap-2">
          <SlidingSegment size="sm" fill value={style} onChange={setStyle} options={[{ value: "week", label: "Week" }, { value: "stats", label: "Stats" }]} />
          <SlidingSegment size="sm" fill value={size} onChange={setSize} options={[{ value: "post", label: "Post" }, { value: "story", label: "Story" }]} />
        </div>
        <canvas ref={canvasRef} className={cn("mx-auto mt-3 w-full rounded-[18px] bg-overlay-hover shadow-[var(--shadow-md)] transition-[max-width] duration-300", size === "story" ? "aspect-[9/16] max-w-[230px]" : "aspect-[4/5] max-w-[300px]")} />
        {style === "week" && (
          <label className="mt-2 flex items-center justify-between gap-3 text-[14px] text-foreground">
            Hide assignment names
            <Switch checked={hideNames} onCheckedChange={setHideNames} aria-label="Hide assignment names" />
          </label>
        )}
        <div className="mt-2 flex flex-wrap gap-2">
          <button onClick={share} disabled={!ready} className="glass-tint flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full px-4 text-[14px] font-semibold text-accent-foreground disabled:opacity-60">
            <Share className="size-4" /> Share
          </button>
          <button onClick={download} disabled={!ready} className="glass-control flex h-10 items-center gap-1.5 rounded-full px-4 text-[14px] font-semibold text-foreground disabled:opacity-60">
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
