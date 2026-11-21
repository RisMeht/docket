"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { EFFECTS, FX_EVENT, type Particle, type Ring } from "@/lib/rewards/fx";

/** One full-screen canvas for check-off effects. Draws only while something
 * is on screen, then stops. It's rendered straight into <body>: inside the
 * app frame it sat under every dialog (the frame is veiled behind them), so
 * "Try this effect" in the Shop played where nobody could see it. */
const noop = () => () => {};

export function FxLayer() {
  const canvas = useRef<HTMLCanvasElement>(null);
  // true in the browser, false while server rendering
  const mounted = useSyncExternalStore(noop, () => true, () => false);

  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    let parts: Particle[] = [];
    let rings: Ring[] = [];
    let flash: { color: string; life: number; max: number } | null = null;
    let raf = 0;
    let last = 0;

    const size = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      c.width = Math.floor(window.innerWidth * dpr);
      c.height = Math.floor(window.innerHeight * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    size();
    window.addEventListener("resize", size);

    const draw = (p: Particle, a: number) => {
      ctx.save();
      ctx.globalAlpha = a;
      ctx.translate(p.x, p.y);
      ctx.fillStyle = p.color;
      ctx.strokeStyle = p.color;
      const s = p.size;
      switch (p.shape) {
        case "dot":
          ctx.beginPath();
          ctx.arc(0, 0, s, 0, Math.PI * 2);
          ctx.fill();
          break;
        case "rect": {
          ctx.rotate(p.rot);
          ctx.scale(1, Math.cos(p.life * 14 + p.rot));
          ctx.fillRect(-s / 2, -s * 0.3, s, s * 0.6);
          break;
        }
        case "star": {
          ctx.rotate(p.rot);
          ctx.beginPath();
          for (let i = 0; i < 10; i++) {
            const r = i % 2 ? s * 0.42 : s;
            const ang = (i * Math.PI) / 5 - Math.PI / 2;
            ctx.lineTo(Math.cos(ang) * r, Math.sin(ang) * r);
          }
          ctx.closePath();
          ctx.shadowColor = p.color;
          ctx.shadowBlur = 8;
          ctx.fill();
          break;
        }
        case "petal":
          ctx.rotate(p.rot);
          ctx.beginPath();
          ctx.ellipse(0, 0, s, s * 0.55, 0, 0, Math.PI * 2);
          ctx.fill();
          break;
        case "shard":
          ctx.rotate(Math.atan2(p.vy, p.vx));
          ctx.beginPath();
          ctx.moveTo(s, 0);
          ctx.lineTo(-s * 0.5, s * 0.35);
          ctx.lineTo(-s * 0.5, -s * 0.35);
          ctx.closePath();
          ctx.fill();
          break;
        case "coin": {
          ctx.rotate(p.rot * 0.2);
          ctx.scale(Math.max(0.15, Math.abs(Math.cos(p.life * 10 + p.rot))), 1);
          ctx.beginPath();
          ctx.arc(0, 0, s, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = "rgba(180,83,9,0.7)";
          ctx.lineWidth = 1.5;
          ctx.stroke();
          ctx.fillStyle = "rgba(255,255,255,0.75)";
          ctx.beginPath();
          ctx.arc(-s * 0.3, -s * 0.3, s * 0.3, 0, Math.PI * 2);
          ctx.fill();
          break;
        }
        case "text":
          ctx.font = `${Math.round(s)}px ui-monospace, "Apple Color Emoji", "Segoe UI Emoji", monospace`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.rotate(p.rot * 0.15);
          ctx.fillText(p.text ?? "", 0, 0);
          break;
        case "streak": {
          const len = Math.min(26, Math.hypot(p.vx, p.vy) * 0.035) + s;
          ctx.rotate(Math.atan2(p.vy, p.vx));
          ctx.lineCap = "round";
          ctx.lineWidth = s;
          ctx.beginPath();
          ctx.moveTo(-len, 0);
          ctx.lineTo(0, 0);
          ctx.stroke();
          break;
        }
        case "glow": {
          const g = ctx.createRadialGradient(0, 0, 0, 0, 0, s);
          g.addColorStop(0, p.color);
          g.addColorStop(1, "transparent");
          ctx.globalCompositeOperation = "lighter";
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(0, 0, s, 0, Math.PI * 2);
          ctx.fill();
          break;
        }
        case "bubble":
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(0, 0, s, 0, Math.PI * 2);
          ctx.globalAlpha = a * 0.35;
          ctx.fill();
          ctx.globalAlpha = a;
          ctx.stroke();
          break;
      }
      ctx.restore();
    };

    const frame = (t: number) => {
      const dt = Math.min(0.033, last ? (t - last) / 1000 : 0.016);
      last = t;
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      if (flash) {
        flash.life += dt;
        const a = Math.max(0, 1 - flash.life / flash.max);
        ctx.fillStyle = flash.color;
        ctx.globalAlpha = a;
        ctx.fillRect(0, 0, window.innerWidth, window.innerHeight);
        ctx.globalAlpha = 1;
        if (a <= 0) flash = null;
      }
      const born: Particle[] = [];
      parts = parts.filter((p) => {
        p.life += dt;
        if (p.life >= p.max) {
          if (p.burst) born.push(...p.burst(p.x, p.y));
          return false;
        }
        p.vx *= 1 - Math.min(1, p.drag * dt);
        p.vy *= 1 - Math.min(1, p.drag * dt);
        p.vy += p.g * dt;
        if (p.sway) p.vx += Math.sin(p.life * p.sway * 2) * 60 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.vr * dt;
        const k = p.life / p.max;
        const a = p.fade === "inout" ? Math.min(1, k * 6, (1 - k) * 2) : k < 0.7 ? 1 : (1 - k) / 0.3;
        draw(p, a);
        return true;
      });
      parts.push(...born);
      rings = rings.filter((r) => {
        r.life += dt;
        if (r.life >= r.max) return false;
        r.r += r.vr * dt * (1 - r.life / r.max);
        ctx.globalAlpha = 1 - r.life / r.max;
        ctx.strokeStyle = r.color;
        ctx.lineWidth = r.width;
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
        return true;
      });
      if (parts.length || rings.length || flash) raf = requestAnimationFrame(frame);
      else {
        raf = 0;
        last = 0;
      }
    };

    const onFx = (e: Event) => {
      const { id, x, y } = (e as CustomEvent<{ id: string; x: number; y: number }>).detail;
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const shot = EFFECTS[id]?.(x, y);
      if (!shot) return;
      // Calm mode: about half as much.
      const calm = document.documentElement.hasAttribute("data-calm");
      const list = calm ? shot.particles.filter((_, i) => i % 2 === 0) : shot.particles;
      parts.push(...list);
      rings.push(...shot.rings);
      if (shot.flash && !calm) flash = { color: shot.flash.color, life: 0, max: shot.flash.max };
      // Keep it light if many burst at once.
      if (parts.length > 600) parts = parts.slice(-600);
      if (!raf) raf = requestAnimationFrame(frame);
    };
    window.addEventListener(FX_EVENT, onFx);
    return () => {
      window.removeEventListener(FX_EVENT, onFx);
      window.removeEventListener("resize", size);
      cancelAnimationFrame(raf);
    };
  }, [mounted]);

  if (!mounted) return null;
  return createPortal(<canvas ref={canvas} aria-hidden className="pointer-events-none fixed inset-0 z-[300] h-screen w-screen" />, document.body);
}
