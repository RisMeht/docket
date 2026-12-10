"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { X } from "@/components/icons";
import { Gem } from "@/components/rewards/art";
import { HOLIDAY_EVENT, type RunReport } from "@/lib/rewards/holiday-event";
import { cn } from "@/lib/utils";

/*
 * Gift Rush: 30 seconds, a sleigh, falling gifts and canes, and coal to
 * dodge. Canvas 2D with every sprite drawn once to an offscreen canvas, so a
 * school Chromebook holds 60 fps. Reduced motion: no shake or squash, fewer
 * particles, gentler snow. The server starts the clock and checks the score
 * (lib/rewards/holiday-event.ts checkRun); this file only plays.
 */

type Kind = 0 | 1 | 2 | 3; // gift, cane, coal, star
type Obj = { x: number; y: number; vy: number; kind: Kind; r: number; rot: number; vr: number };
type Particle = { x: number; y: number; vx: number; vy: number; life: number; max: number; color: string; size: number };
type Floater = { x: number; y: number; text: string; life: number; color: string };
type Flake = { x: number; y: number; r: number; vy: number; drift: number; phase: number };

const SECONDS = HOLIDAY_EVENT.game.seconds;
const SPAWN_CAP = 64;
const MUTE_KEY = "docket-giftrush-muted";

/* ------------------------------------------------------------ sound */

function useSynth() {
  const ctx = useRef<AudioContext | null>(null);
  const [muted, setMuted] = useState(() => {
    try {
      return localStorage.getItem(MUTE_KEY) === "1";
    } catch {
      return false;
    }
  });
  const mutedRef = useRef(muted);
  useEffect(() => {
    mutedRef.current = muted;
  }, [muted]);
  const wake = useCallback(() => {
    if (ctx.current || typeof window === "undefined") return;
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (AC) ctx.current = new AC();
  }, []);
  const tone = useCallback((freq: number, to: number, dur: number, type: OscillatorType, vol: number, delay = 0) => {
    const c = ctx.current;
    if (!c || mutedRef.current) return;
    const t = c.currentTime + delay;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(30, to), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(c.destination);
    o.start(t);
    o.stop(t + dur + 0.02);
  }, []);
  const sfx = useMemo(() => ({
    catch: (combo: number) => tone(520 + Math.min(combo, 20) * 22, 900 + Math.min(combo, 20) * 30, 0.11, "triangle", 0.16),
    cane: (combo: number) => {
      const f = 1046 + Math.min(combo, 20) * 18;
      tone(f, f, 0.38, "sine", 0.1);
      tone(f * 2.76, f * 2.7, 0.22, "sine", 0.035);
    },
    coal: () => {
      tone(150, 48, 0.24, "sine", 0.3);
      tone(90, 40, 0.18, "square", 0.04);
    },
    tick: (last: boolean) => tone(last ? 880 : 660, last ? 880 : 660, 0.09, "sine", 0.12),
    end: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, f, 0.26, "triangle", 0.12, i * 0.09)),
  }), [tone]);
  const toggle = () => {
    setMuted((m) => {
      try {
        localStorage.setItem(MUTE_KEY, m ? "0" : "1");
      } catch {}
      return !m;
    });
  };
  return { wake, sfx, muted, toggle };
}

/* ------------------------------------------------------------ sprites */

function sprite(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const dpr = 2;
  const cv = document.createElement("canvas");
  cv.width = w * dpr;
  cv.height = h * dpr;
  const c = cv.getContext("2d")!;
  c.scale(dpr, dpr);
  draw(c);
  return cv;
}

function sleighSprite() {
  return sprite(112, 64, (c) => {
    // runner
    c.strokeStyle = "#f5c542";
    c.lineWidth = 5;
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(14, 54);
    c.lineTo(88, 54);
    c.quadraticCurveTo(104, 54, 104, 40);
    c.stroke();
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(30, 54);
    c.lineTo(30, 44);
    c.moveTo(74, 54);
    c.lineTo(74, 44);
    c.stroke();
    // body
    const g = c.createLinearGradient(0, 10, 0, 48);
    g.addColorStop(0, "#ff5a6e");
    g.addColorStop(1, "#b10b2b");
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(8, 18);
    c.quadraticCurveTo(6, 46, 26, 46);
    c.lineTo(84, 46);
    c.quadraticCurveTo(98, 46, 98, 30);
    c.lineTo(98, 20);
    c.quadraticCurveTo(88, 26, 80, 22);
    c.lineTo(20, 22);
    c.quadraticCurveTo(14, 12, 8, 18);
    c.fill();
    // trim and gloss
    c.strokeStyle = "#f5c542";
    c.lineWidth = 2.5;
    c.beginPath();
    c.moveTo(14, 30);
    c.quadraticCurveTo(50, 36, 94, 28);
    c.stroke();
    c.fillStyle = "rgba(255,255,255,.35)";
    c.beginPath();
    c.ellipse(36, 28, 20, 3.5, -0.05, 0, Math.PI * 2);
    c.fill();
  });
}

function coalSprite() {
  return sprite(48, 48, (c) => {
    const g = c.createRadialGradient(18, 16, 2, 24, 24, 22);
    g.addColorStop(0, "#5b5f6b");
    g.addColorStop(0.55, "#2b2e36");
    g.addColorStop(1, "#14161b");
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(10, 22);
    c.lineTo(18, 8);
    c.lineTo(33, 7);
    c.lineTo(42, 19);
    c.lineTo(39, 36);
    c.lineTo(24, 42);
    c.lineTo(9, 35);
    c.closePath();
    c.fill();
    c.fillStyle = "rgba(255,255,255,.28)";
    c.beginPath();
    c.moveTo(18, 11);
    c.lineTo(28, 10);
    c.lineTo(22, 18);
    c.closePath();
    c.fill();
    c.fillStyle = "rgba(255,120,60,.35)";
    c.beginPath();
    c.arc(30, 30, 3, 0, Math.PI * 2);
    c.fill();
  });
}

function starSprite() {
  return sprite(48, 48, (c) => {
    const g = c.createLinearGradient(0, 4, 0, 44);
    g.addColorStop(0, "#fff7c2");
    g.addColorStop(0.5, "#facc15");
    g.addColorStop(1, "#d97706");
    c.fillStyle = g;
    c.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const rr = i % 2 ? 9 : 21;
      c.lineTo(24 + Math.cos(a) * rr, 25 + Math.sin(a) * rr);
    }
    c.closePath();
    c.fill();
    c.strokeStyle = "rgba(146,64,14,.55)";
    c.lineWidth = 1.5;
    c.lineJoin = "round";
    c.stroke();
    c.fillStyle = "rgba(255,255,255,.7)";
    c.beginPath();
    c.ellipse(19, 17, 4, 2.2, -0.6, 0, Math.PI * 2);
    c.fill();
  });
}

function glowSprite() {
  return sprite(64, 64, (c) => {
    const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, "rgba(253,224,71,.85)");
    g.addColorStop(1, "rgba(253,224,71,0)");
    c.fillStyle = g;
    c.fillRect(0, 0, 64, 64);
  });
}

function loadImage(src: string) {
  const img = new Image();
  img.decoding = "async";
  img.src = src;
  return img;
}

/* ------------------------------------------------------------ the game */

type Phase = "ready" | "count" | "play" | "sending" | "done";
export type GiftRushProps = {
  playsLeft: number;
  nextPlayIn: number | null;
  best: number;
  onStart: () => Promise<string | null>;
  onFinish: (id: string, report: RunReport) => Promise<{ gems: number; best: number } | null>;
  onClose: () => void;
};

export function GiftRush({ playsLeft, nextPlayIn, best, onStart, onFinish, onClose }: GiftRushProps) {
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [phase, setPhase] = useState<Phase>("ready");
  const [count, setCount] = useState(3);
  const [result, setResult] = useState<{ report: RunReport; gems: number | null; best: number } | null>(null);
  const { wake, sfx, muted, toggle } = useSynth();
  // Stable (memoized on a stable tone), so the loop can hold it.
  const sfxRef = useRef(sfx);
  const runId = useRef<string | null>(null);
  const phaseRef = useRef<Phase>("ready");
  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);
  const reduce = useRef(false);
  const game = useRef({
    w: 360, h: 600, t: 0, spawnIn: 0.6, spawned: 0, x: 180, target: 180, keys: 0,
    score: 0, combo: 0, maxCombo: 0, caught: 0, coal: 0,
    objs: [] as Obj[], parts: [] as Particle[], floats: [] as Floater[], flakes: [] as Flake[],
    shake: 0, squash: 0, flash: 0, gold: 0,
  });
  const art = useRef<{ sleigh: HTMLCanvasElement; coal: HTMLCanvasElement; star: HTMLCanvasElement; glow: HTMLCanvasElement; gift: HTMLImageElement; cane: HTMLImageElement } | null>(null);

  // Size the canvas to its box, at up to 2x for sharpness.
  useEffect(() => {
    reduce.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    art.current = { sleigh: sleighSprite(), coal: coalSprite(), star: starSprite(), glow: glowSprite(), gift: loadImage("/shop-art/wrapped-gift.png"), cane: loadImage("/shop-art/candy-cane.svg") };
    const el = wrap.current;
    const cv = canvas.current;
    if (!el || !cv) return;
    const fit = () => {
      const g = game.current;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      g.w = el.clientWidth;
      g.h = el.clientHeight;
      cv.width = Math.round(g.w * dpr);
      cv.height = Math.round(g.h * dpr);
      cv.getContext("2d")!.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.x = g.target = Math.min(Math.max(g.x, 60), g.w - 60);
      const n = reduce.current ? 26 : 60;
      if (g.flakes.length !== n) g.flakes = Array.from({ length: n }, () => ({ x: Math.random() * g.w, y: Math.random() * g.h, r: 0.8 + Math.random() * 2.2, vy: 14 + Math.random() * 30, drift: 6 + Math.random() * 14, phase: Math.random() * 6 }));
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Keys: arrows or A/D move; Escape closes when not mid-run.
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const g = game.current;
      if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") { g.keys |= 1; e.preventDefault(); }
      if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") { g.keys |= 2; e.preventDefault(); }
      if (e.key === "Escape" && phaseRef.current !== "play" && phaseRef.current !== "sending") onClose();
    };
    const up = (e: KeyboardEvent) => {
      const g = game.current;
      if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") g.keys &= ~1;
      if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") g.keys &= ~2;
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  }, [onClose]);

  const pointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (phaseRef.current !== "play" && phaseRef.current !== "count") return;
    const b = e.currentTarget.getBoundingClientRect();
    game.current.target = e.clientX - b.left;
  };

  const finish = useCallback(async () => {
    const g = game.current;
    const report: RunReport = { score: g.score, caught: g.caught, coal: g.coal, maxCombo: g.maxCombo };
    setPhase("sending");
    sfxRef.current.end();
    const id = runId.current;
    const res = id ? await onFinish(id, report) : null;
    setResult({ report, gems: res ? res.gems : null, best: Math.max(res?.best ?? best, best) });
    setPhase("done");
  }, [onFinish, best]);

  // The loop: runs while the overlay is open (snow keeps falling between runs).
  useEffect(() => {
    const cv = canvas.current;
    if (!cv) return;
    const c = cv.getContext("2d")!;
    let raf = 0;
    let last = performance.now();
    const burst = (x: number, y: number, colors: string[], n: number) => {
      const g = game.current;
      const k = reduce.current ? Math.ceil(n / 3) : n;
      for (let i = 0; i < k; i++) {
        const a = Math.random() * Math.PI * 2;
        const s = 60 + Math.random() * 180;
        g.parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 80, life: 0, max: 0.45 + Math.random() * 0.35, color: colors[i % colors.length], size: 2 + Math.random() * 3 });
      }
    };
    const frame = (now: number) => {
      const g = game.current;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const playing = phaseRef.current === "play";
      const { w, h } = g;
      const groundY = h - 34;
      const sleighY = groundY - 46;

      // ---- update
      if (playing) {
        g.t += dt;
        const p = Math.min(1, g.t / SECONDS);
        g.spawnIn -= dt;
        if (g.spawnIn <= 0 && g.spawned < SPAWN_CAP && g.t < SECONDS - 0.6) {
          g.spawned++;
          g.spawnIn = 0.62 - 0.26 * p;
          const roll = Math.random();
          // A golden star now and then: rarer, quicker, worth the most.
          const kind: Kind = roll < 0.16 + 0.1 * p ? 2 : roll > 0.955 ? 3 : roll < 0.42 ? 1 : 0;
          const r = kind === 2 ? 19 : kind === 3 ? 20 : kind === 1 ? 22 : 24;
          const fast = kind === 3 ? 1.25 : 1;
          g.objs.push({ x: r + Math.random() * (w - 2 * r), y: -r, vy: h * (0.36 + 0.3 * p) * (0.9 + Math.random() * 0.2) * fast, kind, r, rot: (Math.random() - 0.5) * 0.6, vr: (Math.random() - 0.5) * (kind === 3 ? 5 : 2) });
        }
        if (g.keys & 1) g.target -= 560 * dt;
        if (g.keys & 2) g.target += 560 * dt;
        g.target = Math.min(Math.max(g.target, 48), w - 48);
        if (g.t >= SECONDS) {
          phaseRef.current = "sending";
          void finish();
        }
      }
      g.x += (g.target - g.x) * Math.min(1, dt * 16);
      for (const o of g.objs) {
        o.y += o.vy * dt;
        o.rot += o.vr * dt;
      }
      // catches and misses
      if (playing) {
        g.objs = g.objs.filter((o) => {
          const inX = Math.abs(o.x - g.x) < 50 + o.r * 0.4;
          const inY = o.y + o.r * 0.6 > sleighY + 8 && o.y - o.r < sleighY + 34;
          if (inX && inY) {
            if (o.kind === 2) {
              g.coal++;
              g.combo = 0;
              if (!reduce.current) g.shake = 9;
              g.flash = 0.25;
              burst(o.x, o.y, ["#3a3d46", "#6b7280", "#1f2937"], 10);
              g.floats.push({ x: o.x, y: o.y - 10, text: "Coal!", life: 0, color: "#cbd5e1" });
              sfxRef.current.coal();
            } else {
              const mult = 1 + Math.min(HOLIDAY_EVENT.game.maxMultiplier - 1, Math.floor(g.combo / 5));
              const pts = (o.kind === 3 ? HOLIDAY_EVENT.game.star : o.kind === 1 ? HOLIDAY_EVENT.game.cane : HOLIDAY_EVENT.game.gift) * mult;
              g.score += pts;
              g.caught++;
              g.combo++;
              g.maxCombo = Math.max(g.maxCombo, g.combo);
              if (!reduce.current) g.squash = 1;
              burst(o.x, sleighY + 10, o.kind === 3 ? ["#fde047", "#facc15", "#ffffff", "#fef3c7"] : o.kind === 1 ? ["#ff4d64", "#ffffff", "#ffd1d8"] : ["#facc15", "#fb7185", "#ffffff", "#60a5fa"], o.kind === 3 ? 24 : 14);
              if (o.kind === 3) g.gold = reduce.current ? 0.15 : 0.35;
              g.floats.push({ x: o.x, y: sleighY - 6, text: `+${pts}`, life: 0, color: mult > 1 ? "#fde047" : "#ffffff" });
              if (o.kind === 1 || o.kind === 3) sfxRef.current.cane(g.combo + (o.kind === 3 ? 4 : 0));
              else sfxRef.current.catch(g.combo);
            }
            return false;
          }
          if (o.y - o.r > h) {
            if (o.kind !== 2 && o.kind !== 3) g.combo = 0;
            return false;
          }
          return true;
        });
      }
      for (const p of g.parts) {
        p.life += dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 420 * dt;
      }
      g.parts = g.parts.filter((p) => p.life < p.max);
      for (const f of g.floats) {
        f.life += dt;
        f.y -= 46 * dt;
      }
      g.floats = g.floats.filter((f) => f.life < 0.8);
      for (const f of g.flakes) {
        f.y += f.vy * dt * (reduce.current ? 0.5 : 1);
        f.phase += dt;
        if (f.y > h + 4) {
          f.y = -4;
          f.x = Math.random() * w;
        }
      }
      g.shake = Math.max(0, g.shake - dt * 40);
      g.squash = Math.max(0, g.squash - dt * 6);
      g.flash = Math.max(0, g.flash - dt);
      g.gold = Math.max(0, g.gold - dt);

      // ---- draw
      c.save();
      if (g.shake > 0) c.translate((Math.random() - 0.5) * g.shake, (Math.random() - 0.5) * g.shake);
      const sky = c.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, "#0a1535");
      sky.addColorStop(0.7, "#1d3b73");
      sky.addColorStop(1, "#365f9d");
      c.fillStyle = sky;
      c.fillRect(-12, -12, w + 24, h + 24);
      // flakes behind
      c.fillStyle = "rgba(255,255,255,.8)";
      for (const f of g.flakes) {
        c.beginPath();
        c.arc(f.x + Math.sin(f.phase) * f.drift * (reduce.current ? 0.3 : 1), f.y, f.r, 0, Math.PI * 2);
        c.fill();
      }
      // snow ground
      const snow = c.createLinearGradient(0, groundY - 20, 0, h);
      snow.addColorStop(0, "#f4f9ff");
      snow.addColorStop(1, "#c8dcf4");
      c.fillStyle = snow;
      c.beginPath();
      c.moveTo(-12, groundY);
      c.quadraticCurveTo(w * 0.3, groundY - 14, w * 0.55, groundY - 4);
      c.quadraticCurveTo(w * 0.8, groundY + 6, w + 12, groundY - 8);
      c.lineTo(w + 12, h + 12);
      c.lineTo(-12, h + 12);
      c.fill();
      // falling things
      const a = art.current;
      for (const o of g.objs) {
        c.save();
        c.translate(o.x, o.y);
        c.rotate(o.rot);
        const s = o.r * 2.1;
        if (o.kind === 2 && a) c.drawImage(a.coal, -o.r * 1.15, -o.r * 1.15, o.r * 2.3, o.r * 2.3);
        else if (o.kind === 3 && a) {
          c.globalAlpha = 0.45 + 0.25 * Math.sin(g.t * 12);
          c.drawImage(a.glow, -o.r * 2, -o.r * 2, o.r * 4, o.r * 4);
          c.globalAlpha = 1;
          c.drawImage(a.star, -o.r * 1.2, -o.r * 1.2, o.r * 2.4, o.r * 2.4);
        } else if (a) {
          const img = o.kind === 1 ? a.cane : a.gift;
          if (img.complete && img.naturalWidth) c.drawImage(img, -s / 2, -s / 2, s, s);
          else {
            c.fillStyle = o.kind === 1 ? "#e5163a" : "#facc15";
            c.fillRect(-o.r * 0.8, -o.r * 0.8, o.r * 1.6, o.r * 1.6);
          }
        }
        c.restore();
      }
      // sleigh, with a little squash on each catch
      if (a) {
        const sq = g.squash;
        const sw = 112 * (1 + sq * 0.12);
        const sh = 64 * (1 - sq * 0.14);
        c.fillStyle = "rgba(20,40,80,.18)";
        c.beginPath();
        c.ellipse(g.x, groundY - 4, 50, 6, 0, 0, Math.PI * 2);
        c.fill();
        c.drawImage(a.sleigh, g.x - sw / 2, sleighY + (64 - sh) - 8, sw, sh);
      }
      // particles
      for (const p of g.parts) {
        c.globalAlpha = 1 - p.life / p.max;
        c.fillStyle = p.color;
        c.beginPath();
        c.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        c.fill();
      }
      c.globalAlpha = 1;
      // floating points
      c.textAlign = "center";
      c.font = "700 18px ui-sans-serif, system-ui, -apple-system, sans-serif";
      for (const f of g.floats) {
        c.globalAlpha = 1 - f.life / 0.8;
        c.fillStyle = f.color;
        c.fillText(f.text, f.x, f.y);
      }
      c.globalAlpha = 1;
      if (g.gold > 0) {
        c.fillStyle = `rgba(253,224,71,${g.gold * 0.5})`;
        c.fillRect(0, 0, w, h);
      }
      if (g.flash > 0) {
        c.fillStyle = `rgba(15,23,42,${g.flash})`;
        c.fillRect(-12, -12, w + 24, h + 24);
      }
      c.restore();

      // HUD (not shaken)
      if (phaseRef.current === "play" || phaseRef.current === "sending") {
        const left = Math.max(0, SECONDS - g.t);
        c.fillStyle = "rgba(255,255,255,.18)";
        c.fillRect(0, 0, w, 4);
        c.fillStyle = left < 5 ? "#fb7185" : "#7dd3fc";
        c.fillRect(0, 0, (w * left) / SECONDS, 4);
        c.textAlign = "left";
        c.fillStyle = "#ffffff";
        c.font = "800 30px ui-sans-serif, system-ui, -apple-system, sans-serif";
        c.fillText(g.score.toLocaleString(), 16, 46);
        c.textAlign = "right";
        c.font = "700 18px ui-sans-serif, system-ui, -apple-system, sans-serif";
        c.fillText(`${Math.ceil(left)}s`, w - 16, 40);
        const mult = 1 + Math.min(HOLIDAY_EVENT.game.maxMultiplier - 1, Math.floor(g.combo / 5));
        if (g.combo >= 2) {
          c.textAlign = "left";
          c.font = "700 14px ui-sans-serif, system-ui, -apple-system, sans-serif";
          c.fillStyle = mult > 1 ? "#fde047" : "rgba(255,255,255,.75)";
          c.fillText(mult > 1 ? `${g.combo} in a row · x${mult}` : `${g.combo} in a row`, 16, 68);
        }
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [finish]);

  const start = async () => {
    wake();
    setResult(null);
    const id = await onStart();
    if (!id) return;
    runId.current = id;
    const g = game.current;
    Object.assign(g, { t: 0, spawnIn: 0.4, spawned: 0, score: 0, combo: 0, maxCombo: 0, caught: 0, coal: 0, objs: [], parts: [], floats: [], shake: 0, squash: 0, flash: 0 });
    setPhase("count");
    for (let n = 3; n >= 1; n--) {
      setCount(n);
      sfxRef.current.tick(false);
      await new Promise((r) => setTimeout(r, 700));
    }
    sfxRef.current.tick(true);
    setPhase("play");
  };

  const canPlay = playsLeft > 0;
  const more = nextPlayIn == null ? "That's all four plays for today. See you tomorrow." : `Finish ${nextPlayIn} more ${nextPlayIn === 1 ? "thing" : "things"} for another play.`;

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-[#050b1f]/80 p-0 backdrop-blur-sm sm:p-6" role="dialog" aria-modal="true" aria-label="Gift Rush">
      <div ref={wrap} className="relative h-full w-full overflow-hidden bg-[#0a1535] sm:h-[min(86vh,720px)] sm:max-w-[520px] sm:rounded-[28px] sm:shadow-[0_30px_80px_-20px_rgba(0,0,0,.6)]">
        <canvas ref={canvas} onPointerDown={pointer} onPointerMove={pointer} className="absolute inset-0 size-full touch-none select-none" aria-label="Move the sleigh with the mouse, the arrow keys or by dragging" />
        <div className="absolute right-3 top-3 z-[2] flex gap-2" style={{ top: phase === "play" ? 52 : undefined }}>
          <button type="button" onClick={toggle} className="grid h-9 min-w-9 place-items-center rounded-full bg-white/15 px-3 text-[13px] font-semibold text-white backdrop-blur-md transition-transform active:scale-95" aria-pressed={muted}>
            {muted ? "Sound off" : "Sound on"}
          </button>
          {phase !== "play" && phase !== "sending" && (
            <button type="button" onClick={onClose} aria-label="Close Gift Rush" className="grid size-9 place-items-center rounded-full bg-white/15 text-white backdrop-blur-md transition-transform active:scale-95">
              <X className="size-4" weight="bold" />
            </button>
          )}
        </div>

        {phase === "count" && (
          <div className="pointer-events-none absolute inset-0 grid place-items-center">
            <span key={count} className="gr-count text-[96px] font-black tabular-nums text-white [text-shadow:0_6px_30px_rgba(125,211,252,.6)]">{count}</span>
          </div>
        )}

        {(phase === "ready" || phase === "done" || phase === "sending") && (
          <div className="absolute inset-x-0 bottom-0 z-[1] p-4 sm:p-5">
            <div className="gr-card rounded-[24px] border border-white/20 bg-white/12 p-5 text-white shadow-[0_20px_60px_-20px_rgba(0,0,0,.5)] backdrop-blur-xl">
              {phase === "ready" ? (
                <>
                  <p className="text-[13px] font-semibold text-sky-200">Holiday event</p>
                  <h2 className="mt-0.5 text-[30px] font-bold leading-none tracking-[-0.03em]">Gift Rush</h2>
                  <p className="mt-2 text-[14px] leading-snug text-white/80">Catch gifts and candy canes, grab the golden stars, dodge the coal. Five in a row raises your multiplier, up to x5. Drag, use the mouse or the arrow keys.</p>
                  <div className="mt-3 flex flex-wrap gap-2 text-[12px] font-semibold">
                    <span className="rounded-full bg-white/15 px-2.5 py-1">Gift {HOLIDAY_EVENT.game.gift}</span>
                    <span className="rounded-full bg-white/15 px-2.5 py-1">Cane {HOLIDAY_EVENT.game.cane}</span>
                    <span className="rounded-full bg-amber-300/30 px-2.5 py-1">Star {HOLIDAY_EVENT.game.star}</span>
                    <span className="rounded-full bg-white/15 px-2.5 py-1">Best {best.toLocaleString()}</span>
                  </div>
                </>
              ) : phase === "sending" ? (
                <p className="py-6 text-center text-[15px] font-semibold text-white/85">Counting your gifts…</p>
              ) : (
                result && (
                  <>
                    <p className="text-[13px] font-semibold text-sky-200">{result.report.score >= result.best && result.report.score > 0 ? "New best!" : "Time's up"}</p>
                    <p className="gr-pop mt-0.5 text-[48px] font-black leading-none tabular-nums tracking-[-0.04em]">{result.report.score.toLocaleString()}</p>
                    <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                      <Stat label="Caught" value={result.report.caught} />
                      <Stat label="Best run" value={result.report.maxCombo} />
                      <Stat label="Best score" value={result.best} />
                    </div>
                    <p className="mt-3 flex items-center gap-1.5 text-[15px] font-semibold">
                      <Gem className="size-5 text-sky-200" />
                      {result.gems == null ? "This run didn't count" : result.gems > 0 ? `+${result.gems} gems` : `No gems this time. Every ${HOLIDAY_EVENT.game.scorePerGem} points is a gem, up to ${HOLIDAY_EVENT.gameCap} a day from Gift Rush.`}
                    </p>
                  </>
                )
              )}
              {phase !== "sending" && (
                <div className="mt-4 flex flex-col gap-2">
                  <button type="button" disabled={!canPlay} onClick={() => void start()} className={cn("h-12 rounded-full text-[16px] font-bold transition-transform active:scale-[0.98]", canPlay ? "bg-white text-[#0a1535]" : "bg-white/15 text-white/60")}>
                    {canPlay ? `${phase === "done" ? "Play again" : "Play"} · ${playsLeft} ${playsLeft === 1 ? "play" : "plays"} left` : "No plays left"}
                  </button>
                  {!canPlay || playsLeft === 1 ? <p className="text-center text-[12px] text-white/70">{more}</p> : null}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-[14px] bg-white/10 px-2 py-2">
      <p className="text-[18px] font-bold tabular-nums leading-none">{value.toLocaleString()}</p>
      <p className="mt-1 text-[11px] font-semibold text-white/70">{label}</p>
    </div>
  );
}
