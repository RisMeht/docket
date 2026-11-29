/*
 * Paints one Docket wallpaper into a canvas. Loaded by
 * scripts/theme-wallpapers.mjs inside a headless browser, so the canvas
 * blur and gradients match what Chrome would draw.
 *
 * A wallpaper is three passes, each tuned per theme in
 * src/lib/theme-catalog.ts:
 *   1. field: a base gradient with large, heavily blurred colour lights
 *   2. folds: soft layered ribbons (optional), each with a light rim
 *      along its top edge and a shadow beneath, for depth under glass
 *   3. finish: a gentle vignette and fine grain so gradients never band
 */
(function () {
  function smoothPath(ctx, pts, W, H, closeBottom) {
    const p = pts.map(([x, y]) => [x * W, y * H]);
    ctx.moveTo(p[0][0], p[0][1]);
    for (let i = 0; i < p.length - 1; i++) {
      const p0 = p[i - 1] || p[i];
      const p1 = p[i];
      const p2 = p[i + 1];
      const p3 = p[i + 2] || p2;
      const t = 0.18;
      ctx.bezierCurveTo(p1[0] + (p2[0] - p0[0]) * t, p1[1] + (p2[1] - p0[1]) * t, p2[0] - (p3[0] - p1[0]) * t, p2[1] - (p3[1] - p1[1]) * t, p2[0], p2[1]);
    }
    if (closeBottom) {
      ctx.lineTo(W * 1.2, H * 1.2);
      ctx.lineTo(-W * 0.2, H * 1.2);
      ctx.closePath();
    }
  }

  function linear(ctx, W, H, angle, stops) {
    const a = ((angle - 90) * Math.PI) / 180;
    const cx = W / 2, cy = H / 2;
    const len = Math.abs(W * Math.cos(a)) / 2 + Math.abs(H * Math.sin(a)) / 2;
    const g = ctx.createLinearGradient(cx - Math.cos(a) * len, cy - Math.sin(a) * len, cx + Math.cos(a) * len, cy + Math.sin(a) * len);
    stops.forEach((c, i) => (Array.isArray(c) ? g.addColorStop(c[1], c[0]) : g.addColorStop(i / Math.max(1, stops.length - 1), c)));
    return g;
  }

  function transparent(c) {
    const x = document.createElement("canvas").getContext("2d");
    x.fillStyle = c;
    const hex = x.fillStyle;
    if (hex.startsWith("#")) {
      const n = parseInt(hex.slice(1), 16);
      return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},0)`;
    }
    return hex.replace(/rgba?\(([^,]+),([^,]+),([^,)]+).*\)/, "rgba($1,$2,$3,0)");
  }

  function lights(W, H, list, blur) {
    const c = document.createElement("canvas");
    c.width = W;
    c.height = H;
    const x = c.getContext("2d");
    for (const l of list) {
      const r = l.r * Math.max(W, H);
      x.save();
      x.globalCompositeOperation = l.blend || "source-over";
      x.translate(l.x * W, l.y * H);
      x.rotate(((l.rot || 0) * Math.PI) / 180);
      x.scale(1, l.squash || 1);
      const g = x.createRadialGradient(0, 0, 0, 0, 0, r);
      g.addColorStop(0, l.c);
      g.addColorStop(l.core ?? 0.35, l.c);
      // Fade to the same colour, never to transparent black: that is what
      // turns soft gradients grey and muddy.
      g.addColorStop(1, transparent(l.c));
      x.globalAlpha = l.a ?? 1;
      x.fillStyle = g;
      x.beginPath();
      x.arc(0, 0, r, 0, Math.PI * 2);
      x.fill();
      x.restore();
    }
    const out = document.createElement("canvas");
    out.width = W;
    out.height = H;
    const o = out.getContext("2d");
    o.filter = `blur(${blur * (W / 2560)}px)`;
    o.drawImage(c, 0, 0);
    return out;
  }

  window.renderWallpaper = function (canvas, look) {
    const W = canvas.width, H = canvas.height, k = W / 2560;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = linear(ctx, W, H, look.angle ?? 180, look.base);
    ctx.fillRect(0, 0, W, H);

    if (look.lights) ctx.drawImage(lights(W, H, look.lights, look.blur ?? 220), 0, 0);

    for (const f of look.folds || []) {
      // Shadow cast onto the layer behind.
      ctx.save();
      ctx.filter = `blur(${(f.shadowBlur ?? 60) * k}px)`;
      ctx.globalAlpha = f.shadow ?? 0.18;
      ctx.fillStyle = f.shadowColor || "#000";
      ctx.translate(0, (f.shadowY ?? 28) * k);
      ctx.beginPath();
      smoothPath(ctx, f.pts, W, H, true);
      ctx.fill();
      ctx.restore();
      // The ribbon itself, with its own soft focus.
      ctx.save();
      ctx.filter = f.blur ? `blur(${f.blur * k}px)` : "none";
      ctx.globalAlpha = f.a ?? 1;
      ctx.fillStyle = linear(ctx, W, H, f.angle ?? 180, f.fill);
      ctx.beginPath();
      smoothPath(ctx, f.pts, W, H, true);
      ctx.fill();
      ctx.restore();
      // Light catching the top edge.
      if (f.rim) {
        ctx.save();
        ctx.filter = `blur(${(f.rimBlur ?? 6) * k}px)`;
        ctx.globalAlpha = f.rimA ?? 0.6;
        ctx.strokeStyle = f.rim;
        ctx.lineWidth = (f.rimW ?? 3) * k;
        ctx.beginPath();
        smoothPath(ctx, f.pts, W, H, false);
        ctx.stroke();
        ctx.restore();
      }
    }

    if (look.glow) ctx.drawImage(lights(W, H, look.glow, look.glowBlur ?? 160), 0, 0);

    // Bokeh: out-of-focus lights, a soft disc with a slightly brighter rim,
    // the way string lights look through a lens wide open.
    for (const b of look.bokeh || []) {
      const r = b.r * Math.max(W, H);
      ctx.save();
      ctx.globalCompositeOperation = b.blend || "screen";
      ctx.filter = `blur(${(b.blur ?? 2) * k}px)`;
      ctx.globalAlpha = b.a ?? 0.7;
      const g = ctx.createRadialGradient(b.x * W, b.y * H, 0, b.x * W, b.y * H, r);
      g.addColorStop(0, b.c);
      g.addColorStop(0.78, b.c);
      g.addColorStop(0.92, b.rim || b.c);
      g.addColorStop(1, transparent(b.c));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(b.x * W, b.y * H, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Vignette: a whisper of depth at the edges.
    if (look.vignette) {
      const g = ctx.createRadialGradient(W / 2, H * 0.45, Math.min(W, H) * 0.3, W / 2, H / 2, Math.max(W, H) * 0.75);
      g.addColorStop(0, "rgba(0,0,0,0)");
      g.addColorStop(1, look.vignette);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    }

    // Grain, triangular so it dithers the gradients rather than dirtying them.
    const amt = look.grain ?? 3.2;
    if (amt > 0) {
      const img = ctx.getImageData(0, 0, W, H);
      const d = img.data;
      let s = 1337;
      const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
      for (let i = 0; i < d.length; i += 4) {
        const n = (rnd() + rnd() - 1) * amt;
        d[i] += n;
        d[i + 1] += n;
        d[i + 2] += n;
      }
      ctx.putImageData(img, 0, 0);
    }
  };
})();
