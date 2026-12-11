/*
 * Turns the probe's per-frame layout samples (lib.mjs PROBE) into a jump
 * list: every landmark that appears late, moves, resizes, fades, blinks out
 * or swaps theme, with when it happened. Child elements that only move
 * because their parent moved are folded into the parent.
 */

const area = (v) => v[2] * v[3];

export function jumpsFrom(frames, theme, { until = 3000 } = {}) {
  const inWindow = frames.filter((f) => f.t <= until);
  const state = new Map(); // key -> { v, desc, first }
  const events = [];
  // The first frame that drew the page's content (main has something in it).
  let firstContent = null;
  for (const f of inWindow) {
    const moved = [];
    const appeared = [];
    for (const [key, v, isNew, desc] of f.changes) {
      const prev = state.get(key);
      state.set(key, { v, desc, first: prev?.first ?? f.t });
      if (!firstContent && /^main/.test(key) && v[3] > 20) firstContent = f.t;
      if (isNew || !prev) {
        if (v[5] && v[4] > 0.01) appeared.push({ key, v, desc });
        continue;
      }
      const p = prev.v;
      const dx = v[0] - p[0], dy = v[1] - p[1], dw = v[2] - p[2], dh = v[3] - p[3], dop = v[4] - p[4];
      if (Math.abs(dw) > 1 || Math.abs(dh) > 1) events.push({ t: f.t, kind: "resize", key, desc, from: p.slice(0, 4), to: v.slice(0, 4), area: area(v) });
      else if (Math.abs(dx) > 1 || Math.abs(dy) > 1) moved.push({ key, desc, dx, dy, from: p.slice(0, 4), to: v.slice(0, 4), a: area(v) });
      if (Math.abs(dop) > 0.04) events.push({ t: f.t, kind: dop > 0 ? "fade-in" : "fade-out", key, desc, from: p[4], to: v[4], area: area(v) });
      if (p[5] !== v[5]) events.push({ t: f.t, kind: v[5] ? "shown" : "hidden", key, desc, area: area(v) });
    }
    // Moves: one event per distinct offset (the biggest element that moved by it).
    const byDelta = new Map();
    for (const m of moved) {
      const k = `${m.dx},${m.dy}`;
      if (!byDelta.has(k) || byDelta.get(k).a < m.a) byDelta.set(k, m);
    }
    for (const m of byDelta.values()) events.push({ t: f.t, kind: "move", key: m.key, desc: m.desc, from: m.from, to: m.to, dx: m.dx, dy: m.dy, area: m.a });
    // Appearances after the first content frame are late; keep the biggest few per frame.
    if (firstContent !== null && f.t > firstContent + 20) {
      for (const a of appeared.sort((x, y) => area(y.v) - area(x.v)).slice(0, 4)) events.push({ t: f.t, kind: "late", key: a.key, desc: a.desc, to: a.v.slice(0, 4), area: area(a.v) });
    }
    for (const key of f.gone) {
      const s = state.get(key);
      if (s && firstContent !== null && f.t > firstContent && area(s.v) > 2000) events.push({ t: f.t, kind: "gone", key, desc: s.desc, from: s.v.slice(0, 4), area: area(s.v) });
      state.delete(key);
    }
  }
  // One event per animation: consecutive fades or moves of the same element
  // (frames under 120 ms apart) become one "from -> to over t0..t1".
  const merged = [];
  const lastBy = new Map();
  for (const e of events.sort((a, b) => a.t - b.t)) {
    const k = `${e.kind === "fade-out" ? "fade-in" : e.kind}|${e.key}`;
    const prev = lastBy.get(k);
    if (prev && ["fade-in", "fade-out", "move", "resize"].includes(e.kind) && e.t - prev.t1 < 120) {
      prev.t1 = e.t;
      prev.to = e.to;
      if (e.kind === "move") { prev.dx += e.dx; prev.dy += e.dy; }
      if (typeof prev.from === "number" && e.to > prev.from) prev.kind = "fade-in"; else if (typeof prev.from === "number") prev.kind = "fade-out";
      continue;
    }
    const m = { ...e, t1: e.t };
    merged.push(m);
    lastBy.set(k, m);
  }
  events.length = 0;
  events.push(...merged);
  // Gone events: only the biggest per frame (children leave with their parent).
  const filtered = [];
  const goneByT = new Map();
  for (const e of events) {
    if (e.kind !== "gone") { filtered.push(e); continue; }
    if (!goneByT.has(e.t) || goneByT.get(e.t).area < e.area) goneByT.set(e.t, e);
  }
  filtered.push(...goneByT.values());
  filtered.sort((a, b) => a.t - b.t || b.area - a.area);
  const themeSwaps = theme.filter((x) => x.t <= until).slice(1).map((x, i) => ({ t: x.t, from: theme[i].v, to: x.v }));
  const count = (k) => filtered.filter((e) => e.kind === k).length;
  return {
    firstContent,
    summary: {
      total: filtered.length + themeSwaps.length,
      late: count("late"),
      move: count("move"),
      resize: count("resize"),
      fade: count("fade-in") + count("fade-out"),
      shownHidden: count("shown") + count("hidden"),
      gone: count("gone"),
      themeSwaps: themeSwaps.length,
    },
    themeSwaps,
    events: filtered.slice(0, 400),
  };
}

/** Short human line for one event, for the report. */
export function describe(e) {
  const span = e.t1 && e.t1 !== e.t ? `${e.t}-${e.t1}` : `${e.t}`;
  e = { ...e, t: span };
  const where = (e.desc || e.key).replace(/\s+/g, " ").slice(0, 80);
  switch (e.kind) {
    case "late": return `${e.t} ms: appears late: ${where} (${e.to[2]}x${e.to[3]} at y=${e.to[1]})`;
    case "move": return `${e.t} ms: moves ${e.dy ? `${e.dy > 0 ? "down" : "up"} ${Math.abs(e.dy)}px` : ""}${e.dx ? ` ${e.dx > 0 ? "right" : "left"} ${Math.abs(e.dx)}px` : ""}: ${where}`;
    case "resize": return `${e.t} ms: resizes ${e.from[2]}x${e.from[3]} -> ${e.to[2]}x${e.to[3]}: ${where}`;
    case "fade-in": case "fade-out": return `${e.t} ms: ${e.kind} ${e.from} -> ${e.to}: ${where}`;
    case "gone": return `${e.t} ms: disappears: ${where} (${e.from[2]}x${e.from[3]})`;
    default: return `${e.t} ms: ${e.kind}: ${where}`;
  }
}
