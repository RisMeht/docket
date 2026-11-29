/*
 * Christmas Eve: Docket's holiday background, an illustrated scene rather
 * than a colour field. A snowy valley at dusk (or a bright snowy afternoon
 * by day): a village with warm windows and chimney smoke on the left, a
 * big decorated tree with presents on the right, pines, a snowman, a path
 * of lanterns, and snow falling. The sky above stays open and calm so the
 * glass cards in the middle stay readable.
 *
 * Loaded by scripts/theme-wallpapers.mjs next to wallpaper-renderer.js.
 * window.paintChristmasEve(canvas, mode) paints and returns the points the
 * app's live layer twinkles (0-1 of the frame), saved to
 * src/components/scenes/christmas-eve-points.json.
 */
(function () {
  window.paintChristmasEve = function (canvas, mode) {
    const dark = mode === "dark";
    const W = canvas.width, H = canvas.height, k = W / 2560;
    const ctx = canvas.getContext("2d");
    let seed = dark ? 24 : 25;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const rr = (a, b) => a + rnd() * (b - a);
    const X = (x) => x * W, Y = (y) => y * H, S = (v) => v * k;
    const pts = { lights: [], windows: [], lanterns: [], star: null };

    const P = dark
      ? {
          sky: [["#070b24", 0], ["#111a44", 0.32], ["#23285a", 0.52], ["#45325f", 0.66], ["#7a4a5e", 0.74]],
          mountain: "#2b3466", mountainSnow: "#5d6ba4", farForest: "#1c2550", haze: "rgba(90,80,140,0.35)",
          hill: ["#46578f", "#2b3866"], hillRim: "rgba(190,210,255,0.55)", snow: ["#5d6fa8", "#34426f"], snowShadow: "rgba(10,16,48,0.45)",
          pine: ["#123a3a", "#0b2629"], pineSnow: "#9fb2e0", wall: ["#5a2b36", "#4a3c5a", "#234257", "#5a4030"], roofSnow: "#c9d6f6",
          window: "#ffc864", windowGlow: "rgba(255,180,80,0.55)", tree: ["#1a5a43", "#0d3428"], treeSnow: "#b8c8ee",
          smoke: "rgba(200,205,235,0.16)", flake: "rgba(255,255,255,0.85)", ground: "#2a3762",
        }
      : {
          sky: [["#8fb0dc", 0], ["#b6cbe8", 0.3], ["#d9e2f1", 0.5], ["#f2e4e0", 0.64], ["#fbe0c8", 0.73]],
          mountain: "#a9bcdc", mountainSnow: "#eef3fb", farForest: "#8ea6c9", haze: "rgba(240,232,236,0.55)",
          hill: ["#ffffff", "#e6edf7"], hillRim: "rgba(255,255,255,0.95)", snow: ["#ffffff", "#e2eaf5"], snowShadow: "rgba(90,120,170,0.22)",
          pine: ["#2f6a55", "#1e4a3d"], pineSnow: "#ffffff", wall: ["#c2554a", "#e8d6bf", "#5f84b0", "#b8794e"], roofSnow: "#ffffff",
          window: "#ffcf73", windowGlow: "rgba(255,190,90,0.45)", tree: ["#2f7a55", "#1b5038"], treeSnow: "#ffffff",
          smoke: "rgba(255,255,255,0.5)", flake: "rgba(255,255,255,0.95)", ground: "#e9eff8",
        };

    const lin = (x0, y0, x1, y1, stops) => {
      const g = ctx.createLinearGradient(x0, y0, x1, y1);
      stops.forEach(([c, o]) => g.addColorStop(o, c));
      return g;
    };
    const glow = (x, y, r, c, a = 1) => {
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, c);
      g.addColorStop(1, c.replace(/[\d.]+\)$/, "0)"));
      ctx.save();
      ctx.globalAlpha = a;
      ctx.globalCompositeOperation = dark ? "screen" : "source-over";
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };
    // A smooth ridge through points, closed to the bottom.
    const ridge = (points, fill, opts = {}) => {
      const p = points.map(([x, y]) => [X(x), Y(y)]);
      ctx.save();
      if (opts.blur) ctx.filter = `blur(${S(opts.blur)}px)`;
      ctx.beginPath();
      ctx.moveTo(p[0][0], p[0][1]);
      for (let i = 0; i < p.length - 1; i++) {
        const mx = (p[i][0] + p[i + 1][0]) / 2, my = (p[i][1] + p[i + 1][1]) / 2;
        ctx.quadraticCurveTo(p[i][0], p[i][1], mx, my);
      }
      ctx.lineTo(p[p.length - 1][0], p[p.length - 1][1]);
      ctx.lineTo(W + 50, H + 50);
      ctx.lineTo(-50, H + 50);
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
      if (opts.rim) {
        ctx.filter = `blur(${S(2)}px)`;
        ctx.beginPath();
        ctx.moveTo(p[0][0], p[0][1]);
        for (let i = 0; i < p.length - 1; i++) {
          const mx = (p[i][0] + p[i + 1][0]) / 2, my = (p[i][1] + p[i + 1][1]) / 2;
          ctx.quadraticCurveTo(p[i][0], p[i][1], mx, my);
        }
        ctx.strokeStyle = opts.rim;
        ctx.lineWidth = S(opts.rimW || 4);
        ctx.stroke();
      }
      ctx.restore();
    };
    // Height of a ridge at x (the same curve, sampled), for placing things on it.
    const along = (points, x) => {
      for (let i = 0; i < points.length - 1; i++) {
        const [x0, y0] = points[i], [x1, y1] = points[i + 1];
        if (x >= x0 && x <= x1) { const t = (x - x0) / (x1 - x0); return y0 + (y1 - y0) * (t * t * (3 - 2 * t)); }
      }
      return points[points.length - 1][1];
    };

    // A pine: stacked, slightly drooping tiers with snow on each.
    const pine = (cx, base, h, colors = P.pine, snow = P.pineSnow, tiers = 5, alpha = 1) => {
      const w = h * 0.46;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = dark ? "#1a1420" : "#5a3d2c";
      ctx.fillRect(cx - h * 0.035, base - h * 0.1, h * 0.07, h * 0.12);
      for (let t = 0; t < tiers; t++) {
        const f = t / tiers;
        const top = base - h * (0.18 + f * 0.82) - h * 0.2;
        const bot = base - h * 0.08 - f * h * 0.74;
        const tw = w * (1 - f * 0.72);
        ctx.beginPath();
        ctx.moveTo(cx, top);
        ctx.quadraticCurveTo(cx + tw * 0.35, (top + bot) / 2, cx + tw, bot);
        ctx.quadraticCurveTo(cx, bot - h * 0.05, cx - tw, bot);
        ctx.quadraticCurveTo(cx - tw * 0.35, (top + bot) / 2, cx, top);
        ctx.fillStyle = lin(cx - tw, top, cx + tw, bot, [[colors[0], 0], [colors[1], 1]]);
        ctx.fill();
        // Snow resting on the tier.
        ctx.beginPath();
        ctx.moveTo(cx - tw * 0.92, bot - h * 0.004);
        ctx.quadraticCurveTo(cx - tw * 0.4, bot - h * 0.07, cx, bot - h * 0.05);
        ctx.quadraticCurveTo(cx + tw * 0.45, bot - h * 0.075, cx + tw * 0.95, bot - h * 0.002);
        ctx.quadraticCurveTo(cx + tw * 0.4, bot - h * 0.035, cx, bot - h * 0.025);
        ctx.quadraticCurveTo(cx - tw * 0.45, bot - h * 0.03, cx - tw * 0.92, bot - h * 0.004);
        ctx.fillStyle = snow;
        ctx.globalAlpha = alpha * 0.92;
        ctx.fill();
        ctx.globalAlpha = alpha;
      }
      ctx.restore();
    };

    // A cottage on the slope: walls, a snowy roof, a chimney, lit windows.
    const house = (cx, base, w, h, wall, opts = {}) => {
      const roofH = h * 0.7;
      ctx.save();
      // Chimney first, behind the roof.
      const chx = cx + w * 0.22;
      ctx.fillStyle = dark ? "#2a2236" : "#8a4b3c";
      ctx.fillRect(chx, base - h - roofH * 0.8, w * 0.12, roofH * 0.6);
      ctx.fillStyle = P.roofSnow;
      ctx.beginPath();
      ctx.ellipse(chx + w * 0.06, base - h - roofH * 0.8, w * 0.085, h * 0.06, 0, 0, Math.PI * 2);
      ctx.fill();
      // Smoke curling up.
      ctx.filter = `blur(${S(10)}px)`;
      for (let i = 0; i < 5; i++) {
        ctx.fillStyle = P.smoke;
        ctx.beginPath();
        ctx.arc(chx + w * 0.06 + Math.sin(i * 1.3) * w * 0.12 + i * w * 0.05, base - h - roofH - i * h * 0.35, w * (0.07 + i * 0.03), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.filter = "none";
      // Walls.
      ctx.fillStyle = lin(cx - w / 2, base - h, cx + w / 2, base, [[wall, 0], [shade(wall, dark ? -0.25 : -0.12), 1]]);
      ctx.fillRect(cx - w / 2, base - h, w, h);
      // Roof under a thick blanket of snow.
      ctx.fillStyle = dark ? "#251c2e" : "#6b3a33";
      ctx.beginPath();
      ctx.moveTo(cx - w * 0.62, base - h + h * 0.04);
      ctx.lineTo(cx, base - h - roofH);
      ctx.lineTo(cx + w * 0.62, base - h + h * 0.04);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = P.roofSnow;
      ctx.beginPath();
      ctx.moveTo(cx - w * 0.66, base - h + h * 0.02);
      ctx.quadraticCurveTo(cx - w * 0.3, base - h - roofH * 0.55, cx, base - h - roofH - h * 0.05);
      ctx.quadraticCurveTo(cx + w * 0.3, base - h - roofH * 0.55, cx + w * 0.66, base - h + h * 0.02);
      // Icing-like drips along the eave.
      for (let i = 6; i >= 0; i--) {
        const ex = cx - w * 0.66 + (i / 6) * w * 1.32;
        ctx.quadraticCurveTo(ex + w * 0.05, base - h + h * (0.1 + (i % 2) * 0.06), ex, base - h + h * 0.03);
      }
      ctx.closePath();
      ctx.fill();
      // Windows, warm, with a cross of mullions.
      const wins = opts.windows || [[-0.22, 0.42], [0.22, 0.42]];
      for (const [dx, dy] of wins) {
        const wx = cx + dx * w, wy = base - h + dy * h, ws = w * 0.16;
        glow(wx, wy, ws * 3.2, P.windowGlow, 0.9);
        ctx.fillStyle = P.window;
        ctx.fillRect(wx - ws / 2, wy - ws * 0.6, ws, ws * 1.2);
        ctx.fillStyle = dark ? "rgba(60,30,30,0.7)" : "rgba(120,70,40,0.6)";
        ctx.fillRect(wx - S(1.5), wy - ws * 0.6, S(3), ws * 1.2);
        ctx.fillRect(wx - ws / 2, wy - S(1.5), ws, S(3));
        // A little wreath under each window's sill.
        ctx.fillStyle = P.roofSnow;
        ctx.fillRect(wx - ws * 0.65, wy + ws * 0.6, ws * 1.3, S(5));
        pts.windows.push([wx / W, wy / H]);
      }
      // Door with a wreath.
      if (opts.door !== false) {
        const dw = w * 0.17, dh = h * 0.46;
        ctx.fillStyle = dark ? "#2a1a1e" : "#6a3a2e";
        ctx.beginPath();
        ctx.roundRect(cx - dw / 2 + (opts.doorX || 0) * w, base - dh, dw, dh, [dw / 2, dw / 2, 0, 0]);
        ctx.fill();
        ctx.strokeStyle = dark ? "#2f7a55" : "#2f7a55";
        ctx.lineWidth = S(5);
        ctx.beginPath();
        ctx.arc(cx + (opts.doorX || 0) * w, base - dh * 0.68, dw * 0.26, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = "#d6413a";
        ctx.beginPath();
        ctx.arc(cx + (opts.doorX || 0) * w, base - dh * 0.68 + dw * 0.26, S(4), 0, Math.PI * 2);
        ctx.fill();
      }
      // String lights along the eave.
      if (opts.lights) {
        const cols = ["#ff5f57", "#ffd25a", "#5fd08c", "#6fb6ff", "#ff8ad0"];
        for (let i = 0; i <= 9; i++) {
          const t = i / 9;
          const lx = cx - w * 0.6 + t * w * 1.2, ly = base - h + h * 0.08 + Math.sin(t * Math.PI * 3) * h * 0.03 + h * 0.04;
          const c = cols[i % cols.length];
          glow(lx, ly, S(16), hexA(c, 0.7), 0.9);
          ctx.fillStyle = c;
          ctx.beginPath();
          ctx.arc(lx, ly, S(4), 0, Math.PI * 2);
          ctx.fill();
          pts.lights.push([lx / W, ly / H, i % cols.length]);
        }
      }
      ctx.restore();
    };

    function shade(hex, amt) {
      const n = parseInt(hex.slice(1), 16);
      const f = (v) => Math.max(0, Math.min(255, Math.round(v + (amt < 0 ? v * amt : (255 - v) * amt))));
      return `rgb(${f((n >> 16) & 255)},${f((n >> 8) & 255)},${f(n & 255)})`;
    }
    function hexA(hex, a) {
      const n = parseInt(hex.slice(1), 16);
      return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
    }

    // ---- Sky.
    ctx.fillStyle = lin(0, 0, 0, Y(0.78), P.sky);
    ctx.fillRect(0, 0, W, H);
    if (dark) {
      // Stars, denser near the top, a few bright ones with glints.
      for (let i = 0; i < 260; i++) {
        const x = rnd(), y = Math.pow(rnd(), 1.6) * 0.6, r = rr(0.6, 2.1);
        ctx.globalAlpha = rr(0.35, 0.95) * (1 - y * 1.1);
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(X(x), Y(y), S(r), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      for (let i = 0; i < 7; i++) {
        const x = X(rr(0.05, 0.95)), y = Y(rr(0.04, 0.32));
        glow(x, y, S(26), "rgba(220,230,255,0.6)", 0.8);
        ctx.strokeStyle = "rgba(255,255,255,0.7)";
        ctx.lineWidth = S(1.4);
        ctx.beginPath();
        ctx.moveTo(x - S(16), y); ctx.lineTo(x + S(16), y);
        ctx.moveTo(x, y - S(16)); ctx.lineTo(x, y + S(16));
        ctx.stroke();
      }
      // The moon, big and soft, top right.
      glow(X(0.8), Y(0.16), S(520), "rgba(150,160,230,0.35)", 0.9);
      glow(X(0.8), Y(0.16), S(190), "rgba(255,240,210,0.5)", 0.9);
      ctx.fillStyle = lin(X(0.8) - S(70), Y(0.16) - S(70), X(0.8) + S(70), Y(0.16) + S(70), [["#fff7e4", 0], ["#f2dcb4", 1]]);
      ctx.beginPath();
      ctx.arc(X(0.8), Y(0.16), S(70), 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 0.12;
      ctx.fillStyle = "#b89a72";
      [[-20, -14, 14], [18, 10, 18], [-6, 26, 9], [26, -22, 8]].forEach(([dx, dy, r]) => { ctx.beginPath(); ctx.arc(X(0.8) + S(dx), Y(0.16) + S(dy), S(r), 0, Math.PI * 2); ctx.fill(); });
      ctx.globalAlpha = 1;
    } else {
      // Low winter sun behind the hills, and soft cloud banks.
      glow(X(0.62), Y(0.7), S(900), "rgba(255,214,170,0.55)", 1);
      glow(X(0.62), Y(0.68), S(260), "rgba(255,240,215,0.8)", 1);
      ctx.save();
      ctx.filter = `blur(${S(60)}px)`;
      ctx.fillStyle = "rgba(255,255,255,0.55)";
      [[0.12, 0.14, 380, 70], [0.42, 0.08, 300, 50], [0.88, 0.2, 420, 80], [0.66, 0.32, 360, 50]].forEach(([x, y, w, h]) => { ctx.beginPath(); ctx.ellipse(X(x), Y(y), S(w), S(h), 0, 0, Math.PI * 2); ctx.fill(); });
      ctx.restore();
    }

    // ---- Far mountains with snow caps, softened by haze.
    const mtn = [[0, 0.66], [0.08, 0.6], [0.16, 0.64], [0.27, 0.55], [0.38, 0.63], [0.5, 0.6], [0.6, 0.65], [0.72, 0.57], [0.84, 0.63], [0.94, 0.58], [1.02, 0.64]];
    ridge(mtn, P.mountain, { blur: 1.5 });
    ctx.save();
    ctx.globalAlpha = 0.6;
    for (let i = 1; i < mtn.length - 1; i++) {
      const [x, y] = mtn[i];
      if (y > 0.62) continue;
      ctx.fillStyle = P.mountainSnow;
      ctx.beginPath();
      ctx.moveTo(X(x), Y(y) + S(4));
      ctx.lineTo(X(x - 0.035), Y(y + 0.035));
      ctx.lineTo(X(x - 0.015), Y(y + 0.028));
      ctx.lineTo(X(x), Y(y + 0.04));
      ctx.lineTo(X(x + 0.018), Y(y + 0.03));
      ctx.lineTo(X(x + 0.035), Y(y + 0.036));
      ctx.closePath();
      ctx.filter = `blur(${S(3)}px)`;
      ctx.fill();
    }
    ctx.restore();
    ctx.fillStyle = lin(0, Y(0.55), 0, Y(0.72), [[P.haze.replace(/[\d.]+\)$/, "0)"), 0], [P.haze, 1]]);
    ctx.fillRect(0, Y(0.55), W, Y(0.2));

    // ---- A far band of forest.
    const forestLine = [[0, 0.705], [0.2, 0.695], [0.45, 0.71], [0.7, 0.698], [1, 0.705]];
    ridge(forestLine, P.farForest);
    for (let i = 0; i < 150; i++) {
      const x = rnd();
      const h = rr(0.025, 0.05) * H;
      pine(X(x), Y(along(forestLine, x)) + S(6), h, [P.farForest, P.farForest], dark ? "rgba(160,175,225,0.5)" : "rgba(255,255,255,0.8)", 4, 0.95);
    }
    ctx.fillStyle = lin(0, Y(0.66), 0, Y(0.74), [[P.haze.replace(/[\d.]+\)$/, "0)"), 0], [P.haze, 1]]);
    ctx.fillRect(0, Y(0.66), W, Y(0.08));

    // ---- The village hill (left) and the meadow (right).
    const hill = [[-0.02, 0.73], [0.12, 0.715], [0.26, 0.73], [0.42, 0.77], [0.6, 0.79], [0.8, 0.775], [1.02, 0.79]];
    ridge(hill, lin(0, Y(0.72), 0, Y(0.95), [[P.hill[0], 0], [P.hill[1], 1]]), { rim: P.hillRim, rimW: 4 });

    // Pines behind the houses.
    [[0.035, 0.12], [0.07, 0.09], [0.205, 0.1], [0.33, 0.085], [0.365, 0.11], [0.5, 0.075], [0.545, 0.095]].forEach(([x, h]) => pine(X(x), Y(along(hill, x)) + S(8), Y(h), P.pine, P.pineSnow, 5));

    // Houses.
    const homes = [
      [0.1, 0.06, 0.07, P.wall[0], { lights: true }],
      [0.165, 0.045, 0.055, P.wall[1], { windows: [[0, 0.45]], doorX: 0.25 }],
      [0.25, 0.055, 0.06, P.wall[2], { lights: true }],
      [0.42, 0.04, 0.05, P.wall[3], { windows: [[-0.2, 0.45], [0.2, 0.45]], door: false }],
    ];
    for (const [x, w, h, wall, opts] of homes) house(X(x), Y(along(hill, x)) + S(10), X(w), Y(h), wall, opts);

    // A little chapel with a lit steeple window.
    {
      const cx = X(0.305), base = Y(along(hill, 0.305)) + S(10), w = X(0.032), h = Y(0.1);
      ctx.fillStyle = dark ? "#3b3352" : "#efe4d2";
      ctx.fillRect(cx - w / 2, base - h, w, h);
      ctx.fillStyle = dark ? "#251c2e" : "#6b3a33";
      ctx.beginPath(); ctx.moveTo(cx - w * 0.62, base - h); ctx.lineTo(cx, base - h - h * 0.75); ctx.lineTo(cx + w * 0.62, base - h); ctx.fill();
      ctx.fillStyle = P.roofSnow;
      ctx.beginPath(); ctx.moveTo(cx - w * 0.66, base - h + S(2)); ctx.quadraticCurveTo(cx - w * 0.2, base - h - h * 0.4, cx, base - h - h * 0.77); ctx.quadraticCurveTo(cx + w * 0.2, base - h - h * 0.4, cx + w * 0.66, base - h + S(2)); ctx.quadraticCurveTo(cx, base - h - h * 0.08, cx - w * 0.66, base - h + S(2)); ctx.fill();
      ctx.strokeStyle = dark ? "#e8c27a" : "#b08a4a"; ctx.lineWidth = S(3);
      ctx.beginPath(); ctx.moveTo(cx, base - h - h * 0.77); ctx.lineTo(cx, base - h - h * 0.93); ctx.stroke();
      ctx.fillStyle = dark ? "#ffd98a" : "#d9a84a";
      ctx.beginPath(); ctx.arc(cx, base - h - h * 0.95, S(6), 0, Math.PI * 2); ctx.fill();
      const wy = base - h * 0.62;
      glow(cx, wy, w * 1.6, P.windowGlow, 1);
      ctx.fillStyle = P.window;
      ctx.beginPath(); ctx.roundRect(cx - w * 0.17, wy - h * 0.12, w * 0.34, h * 0.24, [w * 0.17, w * 0.17, 0, 0]); ctx.fill();
      pts.windows.push([cx / W, wy / H]);
    }

    // ---- Foreground snow: drifts with blue shadows.
    const drift1 = [[-0.02, 0.86], [0.16, 0.84], [0.34, 0.87], [0.52, 0.89], [0.7, 0.88], [0.86, 0.9], [1.02, 0.88]];
    ctx.save();
    ctx.filter = `blur(${S(40)}px)`;
    ctx.fillStyle = P.snowShadow;
    ctx.translate(0, S(-18));
    ridge(drift1, P.snowShadow);
    ctx.restore();
    ridge(drift1, lin(0, Y(0.84), 0, Y(1), [[P.snow[0], 0], [P.snow[1], 1]]), { rim: P.hillRim, rimW: 3 });

    // Lanterns leading up toward the village.
        [[0.585, 0.955, 1], [0.48, 0.905, 0.8], [0.405, 0.865, 0.62], [0.345, 0.825, 0.5]].forEach(([x, y, s]) => {
      const lx = X(x), ly = Y(y), h = S(70 * s);
      ctx.fillStyle = dark ? "#151a33" : "#3a3a48";
      ctx.fillRect(lx - S(2.5 * s), ly - h, S(5 * s), h);
      glow(lx, ly - h, S(90 * s), "rgba(255,190,100,0.6)", 1);
      ctx.fillStyle = "#ffd98a";
      ctx.beginPath(); ctx.roundRect(lx - S(8 * s), ly - h - S(12 * s), S(16 * s), S(20 * s), S(3 * s)); ctx.fill();
      ctx.fillStyle = P.roofSnow;
      ctx.beginPath(); ctx.ellipse(lx, ly - h - S(13 * s), S(11 * s), S(4 * s), 0, 0, Math.PI * 2); ctx.fill();
      pts.lanterns.push([lx / W, (ly - h - S(2 * s)) / H]);
    });

    // ---- The big tree, dressed for Christmas Eve, on the right.
    {
      const cx = X(0.84), base = Y(0.9), h = Y(0.4), w = h * 0.5;
      glow(cx, base - h * 0.4, h * 0.55, dark ? "rgba(255,190,110,0.22)" : "rgba(255,220,170,0.3)", 1);
      ctx.fillStyle = dark ? "#2a1a1a" : "#5a3d2c";
      ctx.fillRect(cx - w * 0.06, base - h * 0.08, w * 0.12, h * 0.1);
      const tiers = 7;
      const tierBox = [];
      for (let t = 0; t < tiers; t++) {
        const f = t / tiers;
        const top = base - h * (0.2 + f * 0.8) - h * 0.14;
        const bot = base - h * 0.06 - f * h * 0.8;
        const tw = w * (1 - f * 0.8);
        tierBox.push([top, bot, tw]);
        ctx.beginPath();
        ctx.moveTo(cx, top);
        ctx.quadraticCurveTo(cx + tw * 0.3, (top + bot) / 2, cx + tw, bot);
        for (let s = 4; s >= -4; s--) {
          const sx = cx + (s / 4) * tw;
          ctx.quadraticCurveTo(sx + tw * 0.06, bot + h * 0.018, sx, bot);
        }
        ctx.quadraticCurveTo(cx - tw * 0.3, (top + bot) / 2, cx, top);
        ctx.fillStyle = lin(cx - tw, top, cx + tw * 0.6, bot, [[P.tree[0], 0], [P.tree[1], 1]]);
        ctx.fill();
        ctx.save();
        ctx.globalAlpha = dark ? 0.32 : 0.6;
        ctx.fillStyle = P.treeSnow;
        ctx.beginPath();
        ctx.moveTo(cx - tw * 0.85, bot - h * 0.006);
        ctx.quadraticCurveTo(cx - tw * 0.3, bot - h * 0.045, cx + tw * 0.15, bot - h * 0.03);
        ctx.quadraticCurveTo(cx + tw * 0.6, bot - h * 0.04, cx + tw * 0.9, bot - h * 0.004);
        ctx.quadraticCurveTo(cx + tw * 0.3, bot - h * 0.02, cx - tw * 0.85, bot - h * 0.006);
        ctx.fill();
        ctx.restore();
      }
      // Gold bead garland swagged across each tier.
      ctx.save();
      for (let t = 0; t < tiers - 1; t++) {
        const [top, bot, tw] = tierBox[t];
        const y0 = bot - (bot - top) * 0.42;
        ctx.strokeStyle = dark ? "rgba(255,214,130,0.85)" : "rgba(214,160,60,0.9)";
        ctx.lineWidth = S(3.5);
        ctx.setLineDash([S(2), S(7)]);
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(cx - tw * 0.72, y0 - (bot - top) * 0.05);
        ctx.quadraticCurveTo(cx, y0 + (bot - top) * 0.32, cx + tw * 0.72, y0 - (bot - top) * 0.1);
        ctx.stroke();
      }
      ctx.restore();
      // Lights and ornaments scattered inside each tier.
      const cols = ["#ff5f57", "#ffd25a", "#fff3d6", "#5fd08c", "#6fb6ff"];
      for (let t = 0; t < tiers; t++) {
        const [top, bot, tw] = tierBox[t];
        const n = Math.round(9 - t);
        for (let i = 0; i < n; i++) {
          const v = rr(0.35, 0.95);
          const y = top + (bot - top) * v;
          const half = tw * v * 0.85;
          const x = cx + rr(-half, half);
          const ornament = rnd() < 0.35;
          if (ornament) {
            const r = S(rr(9, 14));
            const c = ["#d6413a", "#e8b54a", "#c8d4f0", "#b8325a"][Math.floor(rnd() * 4)];
            ctx.fillStyle = lin(x - r, y - r, x + r, y + r, [[shade(c, 0.45), 0], [c, 0.55], [shade(c, -0.35), 1]]);
            ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = "rgba(255,255,255,0.75)";
            ctx.beginPath(); ctx.arc(x - r * 0.35, y - r * 0.35, r * 0.25, 0, Math.PI * 2); ctx.fill();
          } else {
            const ci = Math.floor(rnd() * cols.length);
            glow(x, y, S(22), hexA(cols[ci], 0.75), 0.95);
            ctx.fillStyle = cols[ci];
            ctx.beginPath(); ctx.arc(x, y, S(4.5), 0, Math.PI * 2); ctx.fill();
            pts.lights.push([x / W, y / H, ci]);
          }
        }
      }
      // The star.
      const sy = base - h - h * 0.05;
      glow(cx, sy, S(170), "rgba(255,214,120,0.45)", 1);
      glow(cx, sy, S(70), "rgba(255,240,200,0.9)", 1);
      ctx.fillStyle = lin(cx - S(30), sy - S(30), cx + S(30), sy + S(30), [["#fff2bf", 0], ["#ffc94a", 1]]);
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? S(14) : S(34);
        ctx.lineTo(cx + Math.cos(a) * r, sy + Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      pts.star = [cx / W, sy / H];

      // Presents under the tree.
      const gifts = [[-0.62, 0.075, 0.06, "#d6413a", "#ffd25a"], [-0.3, 0.06, 0.05, "#2f7a55", "#fff3d6"], [0.28, 0.07, 0.065, "#e8b54a", "#d6413a"], [0.62, 0.055, 0.05, "#5f84b0", "#ffffff"], [0.02, 0.05, 0.045, "#b8325a", "#ffd25a"]];
      for (const [dx, gw, gh, c, rib] of gifts) {
        const gx = cx + dx * w, gwp = gw * h * 1.3, ghp = gh * h * 1.3, gy = base + S(8);
        ctx.fillStyle = lin(gx - gwp / 2, gy - ghp, gx + gwp / 2, gy, [[shade(c, 0.15), 0], [shade(c, -0.2), 1]]);
        ctx.fillRect(gx - gwp / 2, gy - ghp, gwp, ghp);
        ctx.fillStyle = rib;
        ctx.fillRect(gx - S(5), gy - ghp, S(10), ghp);
        ctx.fillRect(gx - gwp / 2, gy - ghp * 0.6, gwp, S(8));
        ctx.strokeStyle = rib; ctx.lineWidth = S(5);
        ctx.beginPath(); ctx.ellipse(gx - S(11), gy - ghp - S(7), S(11), S(7), -0.4, 0, Math.PI * 2); ctx.ellipse(gx + S(11), gy - ghp - S(7), S(11), S(7), 0.4, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = P.roofSnow; ctx.globalAlpha = 0.7;
        ctx.fillRect(gx - gwp / 2, gy - ghp - S(2), gwp, S(5));
        ctx.globalAlpha = 1;
      }
    }

    // Pines framing the tree and the left edge.
    [[0.955, 0.93, 0.3], [0.71, 0.89, 0.17], [0.675, 0.9, 0.12], [0.005, 0.95, 0.32], [0.06, 0.97, 0.2]].forEach(([x, y, h]) => pine(X(x), Y(y), Y(h), P.pine, P.pineSnow, 6));

    // ---- A snowman in a red scarf, near the path.
    {
      const cx = X(0.205), base = Y(0.95), r = S(62);
      ctx.save();
      ctx.filter = `blur(${S(14)}px)`;
      ctx.fillStyle = P.snowShadow;
      ctx.beginPath(); ctx.ellipse(cx + S(20), base + S(4), r * 1.3, r * 0.3, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      const ball = (y, rad) => {
        ctx.fillStyle = ctx.createRadialGradient(cx - rad * 0.35, y - rad * 0.4, rad * 0.1, cx, y, rad);
        ctx.fillStyle.addColorStop(0, dark ? "#e8eeff" : "#ffffff");
        ctx.fillStyle.addColorStop(1, dark ? "#7d8cc2" : "#d3deee");
        ctx.beginPath(); ctx.arc(cx, y, rad, 0, Math.PI * 2); ctx.fill();
      };
      ball(base - r, r);
      ball(base - r * 2.45, r * 0.72);
      ball(base - r * 3.45, r * 0.5);
      // Scarf.
      ctx.fillStyle = "#d6413a";
      ctx.beginPath(); ctx.roundRect(cx - r * 0.55, base - r * 3.02, r * 1.1, r * 0.2, r * 0.1); ctx.fill();
      ctx.beginPath(); ctx.roundRect(cx + r * 0.15, base - r * 2.95, r * 0.22, r * 0.62, r * 0.08); ctx.fill();
      ctx.fillStyle = "#f4f0e8"; ctx.globalAlpha = 0.6;
      ctx.fillRect(cx + r * 0.15, base - r * 2.5, r * 0.22, r * 0.06);
      ctx.globalAlpha = 1;
      // Hat.
      ctx.fillStyle = dark ? "#1a1a28" : "#2b2b36";
      ctx.fillRect(cx - r * 0.5, base - r * 3.9, r, r * 0.1);
      ctx.fillRect(cx - r * 0.32, base - r * 4.4, r * 0.64, r * 0.52);
      ctx.fillStyle = "#d6413a";
      ctx.fillRect(cx - r * 0.32, base - r * 4.0, r * 0.64, r * 0.1);
      // Face and buttons.
      ctx.fillStyle = "#2b2b36";
      [[-0.17, -3.5], [0.17, -3.5]].forEach(([dx, dy]) => { ctx.beginPath(); ctx.arc(cx + dx * r, base + dy * r, r * 0.06, 0, Math.PI * 2); ctx.fill(); });
      [-2.65, -2.35, -2.05].forEach((dy) => { ctx.beginPath(); ctx.arc(cx, base + dy * r, r * 0.06, 0, Math.PI * 2); ctx.fill(); });
      ctx.fillStyle = "#f08a3c";
      ctx.beginPath(); ctx.moveTo(cx, base - r * 3.42); ctx.lineTo(cx + r * 0.42, base - r * 3.36); ctx.lineTo(cx, base - r * 3.3); ctx.fill();
      // Stick arms.
      ctx.strokeStyle = dark ? "#2a1e1a" : "#5a3d2c"; ctx.lineWidth = S(5); ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(cx - r * 0.6, base - r * 2.5); ctx.lineTo(cx - r * 1.4, base - r * 3.0); ctx.lineTo(cx - r * 1.6, base - r * 3.2); ctx.moveTo(cx - r * 1.4, base - r * 3.0); ctx.lineTo(cx - r * 1.55, base - r * 2.9);
      ctx.moveTo(cx + r * 0.6, base - r * 2.5); ctx.lineTo(cx + r * 1.35, base - r * 2.2); ctx.lineTo(cx + r * 1.55, base - r * 2.35); ctx.stroke();
    }

    // Nearest drift, soft at the very bottom.
    const drift2 = [[-0.02, 0.965], [0.25, 0.95], [0.5, 0.975], [0.75, 0.96], [1.02, 0.975]];
    ridge(drift2, lin(0, Y(0.95), 0, Y(1), [[P.snow[0], 0], [P.snow[1], 1]]), { rim: P.hillRim, rimW: 3, blur: 1.5 });

    // ---- Falling snow, baked in lightly (the app adds live flakes over it).
    for (let i = 0; i < 420; i++) {
      const x = rnd(), y = rnd(), r = rr(1.2, 4.5);
      ctx.save();
      ctx.globalAlpha = rr(0.3, 0.85) * (dark ? 0.9 : 1);
      if (r > 3.5) ctx.filter = `blur(${S(2)}px)`;
      ctx.fillStyle = P.flake;
      ctx.beginPath(); ctx.arc(X(x), Y(y), S(r), 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    if (!dark) {
      // Give day flakes a faint edge so they read against pale sky.
      ctx.globalAlpha = 1;
    }

    // ---- Finish: a whisper of vignette and fine grain.
    const v = ctx.createRadialGradient(W / 2, H * 0.45, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.78);
    v.addColorStop(0, "rgba(0,0,0,0)");
    v.addColorStop(1, dark ? "rgba(0,0,10,0.35)" : "rgba(40,60,100,0.08)");
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, W, H);
    const img = ctx.getImageData(0, 0, W, H), d = img.data;
    let s = 1337;
    const nz = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < d.length; i += 4) { const n = (nz() + nz() - 1) * 3; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
    ctx.putImageData(img, 0, 0);

    const round = (a) => a.map((p) => p.map((v, i) => (i < 2 ? Math.round(v * 10000) / 10000 : v)));
    return { lights: round(pts.lights), windows: round(pts.windows), lanterns: round(pts.lanterns), star: pts.star.map((v) => Math.round(v * 10000) / 10000) };
  };
})();
