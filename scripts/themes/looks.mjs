/*
 * The paint for every wallpaper, light and dark. Coordinates are 0..1 of
 * the frame; a light's radius `r` is a fraction of the long edge. Rendered
 * by wallpaper-renderer.js. Colour gathers toward the edges and corners so
 * the middle, where the work sits, stays calm under the glass.
 */

const L = (x, y, r, c, a = 1, extra = {}) => ({ x, y, r, c, a, ...extra });

export const LOOKS = {
  // ── Glow: soft colour fields ───────────────────────────────────────
  bloom: {
    light: {
      base: ["#ece8fb", "#f3e6f4"], angle: 135, blur: 260,
      lights: [L(0.02, 0.05, 0.5, "#aebfff"), L(0.98, 0.0, 0.42, "#f8bfe0"), L(0.85, 1.0, 0.52, "#b9a4ff"), L(0.05, 1.02, 0.42, "#ffcdb8", 0.9), L(0.5, 0.48, 0.3, "#f7f3ff", 0.7)],
      grain: 3.8,
    },
    dark: {
      base: ["#0d0b1d", "#160d22"], angle: 135, blur: 260,
      lights: [L(0.0, 0.05, 0.5, "#2c37a8", 0.85), L(1.0, 0.0, 0.4, "#7a2a86", 0.7), L(0.85, 1.02, 0.52, "#4a24a8", 0.8), L(0.05, 1.05, 0.4, "#8a2f52", 0.5)],
      vignette: "rgba(0,0,0,0.3)", grain: 3.8,
    },
  },
  tide: {
    light: {
      base: ["#e3f3f5", "#e4eef8"], angle: 160, blur: 260,
      lights: [L(0.0, 0.0, 0.5, "#93dde9"), L(1.0, 0.12, 0.42, "#a9c8ff", 0.95), L(0.72, 1.04, 0.54, "#7fd3c8"), L(0.08, 0.95, 0.38, "#c8f0e2")],
      grain: 3.8,
    },
    dark: {
      base: ["#04121a", "#061624"], angle: 160, blur: 260,
      lights: [L(0.0, 0.0, 0.5, "#0b5a70", 0.85), L(1.0, 0.15, 0.42, "#173c8c", 0.7), L(0.72, 1.04, 0.54, "#08675e", 0.8)],
      vignette: "rgba(0,0,0,0.3)", grain: 3.8,
    },
  },
  daybreak: {
    light: {
      base: ["#fbeee6", "#fae6e2"], angle: 150, blur: 260,
      lights: [L(0.0, 0.0, 0.48, "#ffc7a6"), L(1.0, 0.02, 0.42, "#ffbccb", 0.95), L(0.9, 1.04, 0.52, "#ffa98f", 0.9), L(0.04, 1.0, 0.44, "#ffdca0")],
      grain: 3.8,
    },
    dark: {
      base: ["#170a0c", "#1d0c12"], angle: 150, blur: 260,
      lights: [L(0.0, 0.0, 0.48, "#7a2a1c", 0.8), L(1.0, 0.02, 0.4, "#6e1f40", 0.7), L(0.9, 1.05, 0.52, "#8a3416", 0.75), L(0.04, 1.04, 0.4, "#6a4614", 0.55)],
      vignette: "rgba(0,0,0,0.3)", grain: 3.8,
    },
  },
  meadow: {
    light: {
      base: ["#eef4e6", "#eaf2ea"], angle: 160, blur: 260,
      lights: [L(0.0, 0.02, 0.48, "#c6e6a4"), L(1.0, 0.04, 0.4, "#fbe9a8", 0.9), L(0.82, 1.04, 0.54, "#a3d9b4"), L(0.06, 1.0, 0.4, "#d6ecb4")],
      grain: 3.8,
    },
    dark: {
      base: ["#08110b", "#0a140f"], angle: 160, blur: 260,
      lights: [L(0.0, 0.02, 0.48, "#285a26", 0.8), L(1.0, 0.06, 0.38, "#5a521c", 0.5), L(0.82, 1.05, 0.54, "#155a40", 0.8)],
      vignette: "rgba(0,0,0,0.3)", grain: 3.8,
    },
  },
  prism: {
    light: {
      base: ["#f1eef8", "#eef4f6"], angle: 120, blur: 240,
      lights: [L(0.0, 0.0, 0.42, "#ffc2d6"), L(0.55, -0.08, 0.36, "#ffe1a8", 0.9), L(1.02, 0.18, 0.4, "#a8e6d8"), L(0.95, 1.0, 0.46, "#a9c0ff"), L(0.2, 1.05, 0.44, "#d2b4ff")],
      grain: 3.8,
    },
    dark: {
      base: ["#0b0b16", "#0c1018"], angle: 120, blur: 240,
      lights: [L(0.0, 0.0, 0.42, "#7a1f4a", 0.7), L(0.55, -0.1, 0.34, "#6a4a14", 0.5), L(1.02, 0.18, 0.4, "#0f6a5a", 0.7), L(0.95, 1.02, 0.46, "#2238a0", 0.75), L(0.2, 1.06, 0.42, "#4a2490", 0.7)],
      vignette: "rgba(0,0,0,0.3)", grain: 3.8,
    },
  },

  orchid: {
    light: {
      base: ["#f8eaf3", "#f1e8f8"], angle: 140, blur: 260,
      lights: [L(0.0, 0.02, 0.48, "#f6b6d8"), L(1.0, 0.04, 0.42, "#d3b6ff", 0.95), L(0.86, 1.04, 0.52, "#f3a9c9", 0.9), L(0.06, 1.02, 0.42, "#ffd0e0", 0.9)],
      grain: 3.4,
    },
    dark: {
      base: ["#170a17", "#140c20"], angle: 140, blur: 260,
      lights: [L(0.0, 0.02, 0.48, "#7a1e5c", 0.8), L(1.0, 0.04, 0.4, "#4a2296", 0.7), L(0.86, 1.06, 0.52, "#6e1a4a", 0.75)],
      vignette: "rgba(0,0,0,0.3)", grain: 3.8,
    },
  },

  // ── Forms: sculpted shapes with light on their edges ──────────────
  sandstone: {
    light: {
      base: [["#f7e4d3", 0], ["#f4d4bd", 0.55], ["#efc6aa", 1]], blur: 220,
      lights: [L(0.8, 0.14, 0.32, "#fff1dc"), L(0.08, 0.06, 0.34, "#f7d0cc", 0.75)],
      folds: [
        { pts: [[-0.05, 0.6], [0.22, 0.49], [0.52, 0.57], [0.8, 0.44], [1.05, 0.5]], fill: ["#f0c6a6", "#e2a985"], angle: 100, rim: "#fff4e6", rimA: 0.85, rimW: 3, shadow: 0.14, shadowColor: "#8a4f2e", blur: 1.5 },
        { pts: [[-0.05, 0.74], [0.3, 0.64], [0.62, 0.72], [1.05, 0.62]], fill: ["#e9b391", "#d3926f"], angle: 80, rim: "#ffeadb", rimA: 0.75, shadow: 0.16, shadowColor: "#7a3f22", blur: 1 },
        { pts: [[-0.05, 0.89], [0.38, 0.8], [0.74, 0.87], [1.05, 0.79]], fill: ["#dc9f7f", "#c47d5d"], angle: 100, rim: "#ffe2cc", rimA: 0.7, shadow: 0.18, shadowColor: "#6a3218" },
      ],
      glow: [L(0.78, 0.38, 0.3, "#fff0dc", 0.35)], glowBlur: 200,
      grain: 3.8,
    },
    dark: {
      base: [["#140e1e", 0], ["#24151e", 0.55], ["#33191c", 1]], blur: 220,
      lights: [L(0.8, 0.16, 0.26, "#6a3440", 0.7), L(0.1, 0.06, 0.32, "#251f55", 0.8)],
      folds: [
        { pts: [[-0.05, 0.6], [0.22, 0.49], [0.52, 0.57], [0.8, 0.44], [1.05, 0.5]], fill: ["#4a2a32", "#36202a"], angle: 100, rim: "#d0907c", rimA: 0.55, rimW: 3, shadow: 0.4, blur: 1.5 },
        { pts: [[-0.05, 0.74], [0.3, 0.64], [0.62, 0.72], [1.05, 0.62]], fill: ["#381e26", "#28161e"], angle: 80, rim: "#b47262", rimA: 0.45, shadow: 0.45, blur: 1 },
        { pts: [[-0.05, 0.89], [0.38, 0.8], [0.74, 0.87], [1.05, 0.79]], fill: ["#28141a", "#1a0c12"], angle: 100, rim: "#9a5a4a", rimA: 0.4, shadow: 0.5 },
      ],
      vignette: "rgba(0,0,0,0.3)", grain: 3.8,
    },
  },
  silk: {
    light: {
      base: ["#ecefff", "#f5edf9"], angle: 160, blur: 240,
      lights: [L(0.04, 0.06, 0.42, "#c4d6ff"), L(0.98, 0.05, 0.3, "#f6d6f0", 0.8)],
      folds: [
        { pts: [[-0.1, 0.92], [0.18, 0.66], [0.44, 0.74], [0.74, 0.42], [1.1, 0.26]], fill: [["#d8e1ff", 0], ["#c4bff6", 0.5], ["#f0c8ea", 1]], angle: 110, rim: "#ffffff", rimA: 0.95, rimW: 4, rimBlur: 3, shadow: 0.14, shadowColor: "#5a4a9a", shadowBlur: 60, blur: 1 },
        { pts: [[-0.1, 1.04], [0.28, 0.84], [0.58, 0.88], [0.84, 0.64], [1.1, 0.55]], fill: [["#bccbff", 0], ["#aca6ef", 0.5], ["#e2b0e0", 1]], angle: 110, rim: "#ffffff", rimA: 0.85, rimW: 3, shadow: 0.16, shadowColor: "#4a3a8a" },
      ],
      glow: [L(0.72, 0.5, 0.22, "#ffffff", 0.35)], glowBlur: 180,
      grain: 3.8,
    },
    dark: {
      base: ["#0b0b1c", "#130b1d"], angle: 160, blur: 240,
      lights: [L(0.04, 0.06, 0.42, "#1c2870", 0.8), L(0.98, 0.05, 0.3, "#4a1a52", 0.6)],
      folds: [
        { pts: [[-0.1, 0.92], [0.18, 0.66], [0.44, 0.74], [0.74, 0.42], [1.1, 0.26]], fill: [["#1e2766", 0], ["#2d2474", 0.5], ["#521f64", 1]], angle: 110, rim: "#a4adff", rimA: 0.6, rimW: 3, shadow: 0.45, shadowBlur: 60, blur: 1 },
        { pts: [[-0.1, 1.04], [0.28, 0.84], [0.58, 0.88], [0.84, 0.64], [1.1, 0.55]], fill: [["#141a4a", 0], ["#20185a", 0.5], ["#3a1448", 1]], angle: 110, rim: "#c8a0ff", rimA: 0.5, rimW: 2.5, shadow: 0.5 },
      ],
      vignette: "rgba(0,0,0,0.3)", grain: 3.8,
    },
  },
  ripple: {
    light: {
      base: ["#e6eefc", "#e8f2f8"], angle: 180, blur: 240,
      lights: [L(0.95, 0.0, 0.4, "#c9dcff"), L(0.0, 0.1, 0.36, "#d6ecf6", 0.9)],
      folds: [
        { pts: [[-0.05, 0.5], [0.3, 0.56], [0.6, 0.5], [1.05, 0.58]], fill: ["#d2e1fa", "#bcd2f4"], angle: 90, rim: "#ffffff", rimA: 0.9, rimW: 3, shadow: 0.1, shadowColor: "#2a4a8a", blur: 1 },
        { pts: [[-0.05, 0.64], [0.35, 0.7], [0.68, 0.63], [1.05, 0.71]], fill: ["#b9d0f4", "#a2bfee"], angle: 90, rim: "#ffffff", rimA: 0.85, shadow: 0.12, shadowColor: "#2a4a8a" },
        { pts: [[-0.05, 0.78], [0.4, 0.84], [0.72, 0.77], [1.05, 0.85]], fill: ["#9fbcec", "#88a9e4"], angle: 90, rim: "#f4f8ff", rimA: 0.8, shadow: 0.14, shadowColor: "#1a3a7a" },
        { pts: [[-0.05, 0.92], [0.45, 0.97], [0.76, 0.9], [1.05, 0.98]], fill: ["#86a7e2", "#7295d8"], angle: 90, rim: "#eef4ff", rimA: 0.75, shadow: 0.16, shadowColor: "#1a3a7a" },
      ],
      grain: 3.8,
    },
    dark: {
      base: ["#060b18", "#070d1c"], angle: 180, blur: 240,
      lights: [L(0.95, 0.0, 0.4, "#1a2e6a", 0.8), L(0.0, 0.1, 0.36, "#0f2a40", 0.8)],
      folds: [
        { pts: [[-0.05, 0.5], [0.3, 0.56], [0.6, 0.5], [1.05, 0.58]], fill: ["#13203f", "#101b38"], angle: 90, rim: "#7fa0ff", rimA: 0.5, rimW: 2.5, shadow: 0.4, blur: 1 },
        { pts: [[-0.05, 0.64], [0.35, 0.7], [0.68, 0.63], [1.05, 0.71]], fill: ["#101a36", "#0d1630"], angle: 90, rim: "#6a8cf0", rimA: 0.45, shadow: 0.45 },
        { pts: [[-0.05, 0.78], [0.4, 0.84], [0.72, 0.77], [1.05, 0.85]], fill: ["#0c152c", "#0a1226"], angle: 90, rim: "#5a7ae0", rimA: 0.4, shadow: 0.5 },
        { pts: [[-0.05, 0.92], [0.45, 0.97], [0.76, 0.9], [1.05, 0.98]], fill: ["#091022", "#070d1c"], angle: 90, rim: "#4a68c8", rimA: 0.35, shadow: 0.5 },
      ],
      vignette: "rgba(0,0,0,0.3)", grain: 3.8,
    },
  },

  // ── Places: atmosphere more than detail ───────────────────────────
  horizon: {
    light: {
      base: [["#cfe0f3", 0], ["#e6ebf2", 0.5], ["#f6e6d6", 0.6], ["#dbe7ee", 0.615], ["#bcd3e2", 1]], blur: 180,
      lights: [L(0.66, 0.58, 0.26, "#ffe9cc", 0.95, { squash: 0.42 }), L(0.04, 0.06, 0.36, "#bcd2f2", 0.8), L(0.66, 0.8, 0.3, "#f1e4d4", 0.45, { squash: 0.5 })],
      glow: [L(0.66, 0.6, 0.05, "#fffaf2", 0.9, { squash: 0.3 })], glowBlur: 40,
      grain: 3.8,
    },
    dark: {
      base: [["#060a18", 0], ["#101a36", 0.5], ["#3a2840", 0.6], ["#0f1a2c", 0.615], ["#050913", 1]], blur: 180,
      lights: [L(0.66, 0.58, 0.24, "#704a5c", 0.8, { squash: 0.42 }), L(0.04, 0.06, 0.36, "#18285a", 0.7), L(0.66, 0.78, 0.24, "#3a2a3e", 0.5, { squash: 0.5 })],
      glow: [L(0.66, 0.6, 0.04, "#ffd6ae", 0.6, { squash: 0.3 })], glowBlur: 40,
      vignette: "rgba(0,0,0,0.3)", grain: 3.8,
    },
  },
  alpenglow: {
    light: {
      base: [["#f3dcd8", 0], ["#f1e4e6", 0.45], ["#e3e6f0", 1]], blur: 200,
      lights: [L(0.25, 0.1, 0.36, "#ffd2c4", 0.9), L(0.9, 0.05, 0.3, "#f5c8d8", 0.8)],
      folds: [
        { pts: [[-0.05, 0.62], [0.12, 0.5], [0.24, 0.56], [0.4, 0.36], [0.56, 0.52], [0.7, 0.44], [0.86, 0.54], [1.05, 0.46]], fill: ["#dcc6d6", "#c4b8d4"], angle: 90, rim: "#fff2ee", rimA: 0.8, rimW: 3, shadow: 0.1, shadowColor: "#4a3a6a", blur: 6 },
        { pts: [[-0.05, 0.74], [0.2, 0.62], [0.36, 0.7], [0.58, 0.58], [0.78, 0.7], [1.05, 0.6]], fill: ["#b9b4d2", "#a4a8cc"], angle: 90, rim: "#fbeef2", rimA: 0.7, shadow: 0.14, shadowColor: "#3a3a6a", blur: 2 },
        { pts: [[-0.05, 0.88], [0.3, 0.8], [0.6, 0.86], [1.05, 0.78]], fill: ["#9ea6c8", "#8c96be"], angle: 90, rim: "#eef0fa", rimA: 0.6, shadow: 0.16, shadowColor: "#2a2a5a" },
      ],
      glow: [L(0.4, 0.3, 0.2, "#fff0ea", 0.4)], glowBlur: 160,
      grain: 3.8,
    },
    dark: {
      base: [["#0c0c1e", 0], ["#18142a", 0.45], ["#0e1224", 1]], blur: 200,
      lights: [L(0.25, 0.1, 0.36, "#3a2448", 0.8), L(0.9, 0.05, 0.3, "#24284a", 0.8)],
      folds: [
        { pts: [[-0.05, 0.62], [0.12, 0.5], [0.24, 0.56], [0.4, 0.36], [0.56, 0.52], [0.7, 0.44], [0.86, 0.54], [1.05, 0.46]], fill: ["#22203c", "#1c1c36"], angle: 90, rim: "#c8b0e0", rimA: 0.5, rimW: 2.5, shadow: 0.35, blur: 6 },
        { pts: [[-0.05, 0.74], [0.2, 0.62], [0.36, 0.7], [0.58, 0.58], [0.78, 0.7], [1.05, 0.6]], fill: ["#171830", "#13152a"], angle: 90, rim: "#9a92c8", rimA: 0.4, shadow: 0.45, blur: 2 },
        { pts: [[-0.05, 0.88], [0.3, 0.8], [0.6, 0.86], [1.05, 0.78]], fill: ["#0f1124", "#0b0d1c"], angle: 90, rim: "#7a7ab0", rimA: 0.35, shadow: 0.5 },
      ],
      vignette: "rgba(0,0,0,0.3)", grain: 3.8,
    },
  },
  borealis: {
    light: {
      base: ["#e8f2f4", "#e6ecf7"], angle: 180, blur: 220,
      lights: [L(0.18, 0.12, 0.44, "#a8ecd4", 1, { squash: 0.42, rot: -12 }), L(0.68, 0.06, 0.4, "#b2d6ff", 0.95, { squash: 0.46, rot: 8 }), L(0.98, 0.3, 0.3, "#dcc4fc", 0.9), L(0.5, 1.05, 0.46, "#cfe0f5", 0.85)],
      grain: 3.8,
    },
    dark: {
      base: [["#03060e", 0], ["#05101e", 0.7], ["#071824", 1]], blur: 200,
      lights: [L(0.22, 0.16, 0.42, "#0c8a6e", 0.75, { squash: 0.34, rot: -14 }), L(0.62, 0.08, 0.36, "#16729c", 0.6, { squash: 0.38, rot: 6 }), L(0.94, 0.24, 0.26, "#5432a0", 0.6)],
      glow: [L(0.25, 0.15, 0.24, "#38f0b4", 0.3, { squash: 0.16, rot: -14 })], glowBlur: 70,
      vignette: "rgba(0,0,0,0.25)", grain: 3.8,
    },
  },

  frost: {
    light: {
      base: [["#e9f1f8", 0], ["#f1f5fa", 0.6], ["#e6eef7", 1]], angle: 180, blur: 240,
      lights: [L(0.04, 0.0, 0.46, "#cfe2f6"), L(0.96, 0.06, 0.38, "#dfe6fb", 0.95), L(0.5, 1.06, 0.5, "#ffffff", 0.9), L(0.92, 0.96, 0.32, "#d4e8f4", 0.8)],
      grain: 3.8,
    },
    dark: {
      base: [["#060c18", 0], ["#0a1424", 0.6], ["#0c1a2c", 1]], angle: 180, blur: 240,
      lights: [L(0.04, 0.0, 0.46, "#15305a", 0.85), L(0.96, 0.06, 0.36, "#1f2a5c", 0.75), L(0.5, 1.08, 0.48, "#1c3a5a", 0.7)],
      vignette: "rgba(0,0,0,0.25)", grain: 3.8,
    },
  },

  // ── Quiet: almost nothing ─────────────────────────────────────────
  pearl: {
    light: {
      base: ["#f6f6f8", "#f0f0f4"], blur: 280,
      lights: [L(0.04, 0.04, 0.42, "#e2e9fb", 0.95), L(0.98, 0.1, 0.34, "#f6e4ee", 0.9), L(0.8, 1.02, 0.44, "#e0f1ea", 0.95), L(0.1, 1.0, 0.36, "#f6ece0", 0.9)],
      grain: 3.8,
    },
    dark: {
      base: ["#131316", "#17171b"], blur: 280,
      lights: [L(0.04, 0.04, 0.42, "#262c3c", 0.9), L(0.9, 1.0, 0.44, "#2c2632", 0.9)],
      vignette: "rgba(0,0,0,0.25)", grain: 3.8,
    },
  },
  graphite: {
    light: {
      base: ["#e8e9ec", "#dcdee3"], blur: 260,
      lights: [L(0.12, -0.05, 0.5, "#f8f9fb"), L(0.95, 1.0, 0.42, "#c6cad2", 0.85)],
      grain: 3.8,
    },
    dark: {
      base: ["#0b0b0d", "#0f1013"], blur: 260,
      lights: [L(0.15, -0.08, 0.5, "#2a2c32"), L(0.95, 1.02, 0.36, "#1d1e24", 0.9)],
      vignette: "rgba(0,0,0,0.25)", grain: 3.8,
    },
  },
};

// ── Seasonal: Christmas Eve (shown by Christmas mode, id "village") ──
// Warm string lights out of focus over fresh snow. The lights are seeded
// so a repaint gives the same picture.
function holidayBokeh(dark) {
  // By night, a classic string: gold, red and a little green. By day the
  // lights read as warm gold through snow, so the palette stays warm.
  const warm = dark ? ["#ffb54a", "#ff6a5c", "#ffd98a", "#5fd08c", "#ffcf6a", "#ff7f66", "#ffe0a0"] : ["#f3b25c", "#f09a52", "#eb7a62", "#f6c97e", "#f3b25c", "#9fcf9a"];
  let s = 11;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const out = [];
  const blend = dark ? "screen" : "multiply";
  // Strands along the top and bottom, kept off the middle of the frame,
  // at three depths: big and soft, mid, and small sharp sparks.
  const strand = (n, y0, y1, depth) => {
    for (let i = 0; i < n; i++) {
      const x = r();
      if (Math.abs(x - 0.5) < 0.2 && r() < 0.8) continue;
      const y = y0 + r() * (y1 - y0);
      const c = warm[Math.floor(r() * warm.length)];
      if (depth === 0) out.push({ x, y, r: 0.03 + r() * 0.03, c, a: dark ? 0.22 + r() * 0.12 : 0.16 + r() * 0.1, blur: 26, blend });
      if (depth === 1) out.push({ x, y, r: 0.012 + r() * 0.012, c, rim: dark ? "#fff3dc" : c, a: dark ? 0.55 + r() * 0.25 : 0.26 + r() * 0.16, blur: dark ? 4 : 7, blend });
      if (depth === 2) out.push(dark ? { x, y, r: 0.003 + r() * 0.003, c: "#fff6e0", a: 0.75 + r() * 0.25, blur: 0.8, blend } : { x, y, r: 0.0035 + r() * 0.003, c: "#ffffff", a: 0.9, blur: 1.5, blend: "source-over" });
    }
  };
  strand(14, 0.0, 0.3, 0); strand(24, 0.03, 0.24, 1); strand(30, 0.02, 0.26, 2);
  strand(10, 0.72, 1.0, 0); strand(16, 0.76, 0.95, 1); strand(20, 0.78, 0.97, 2);
  return out;
}

LOOKS.village = {
  light: {
    base: [["#e7eef8", 0], ["#f1f3f8", 0.55], ["#f7f4f1", 1]], angle: 180, blur: 240,
    lights: [L(0.0, 0.0, 0.42, "#cddcf3", 0.9), L(1.0, 0.04, 0.38, "#f3d8dc", 0.75), L(0.5, 1.08, 0.5, "#fff2df", 0.8)],
    folds: [
      { pts: [[-0.05, 0.86], [0.25, 0.81], [0.55, 0.85], [0.82, 0.79], [1.05, 0.83]], fill: ["#f4f7fc", "#e4eaf4"], angle: 180, rim: "#ffffff", rimA: 0.9, rimW: 4, rimBlur: 4, shadow: 0.08, shadowColor: "#4a6a9a", shadowBlur: 70, blur: 6 },
      { pts: [[-0.05, 0.95], [0.35, 0.9], [0.7, 0.94], [1.05, 0.9]], fill: ["#ffffff", "#eef2f8"], angle: 180, rim: "#ffffff", rimA: 0.9, rimBlur: 4, shadow: 0.08, shadowColor: "#4a6a9a", shadowBlur: 70, blur: 3 },
    ],
    glow: [L(0.12, 0.1, 0.16, "#ffd9a8", 0.45, { squash: 0.5 }), L(0.88, 0.12, 0.16, "#ffc8c0", 0.4, { squash: 0.5 }), L(0.15, 0.86, 0.14, "#ffe2b8", 0.35, { squash: 0.5 }), L(0.86, 0.86, 0.14, "#ffd0c8", 0.35, { squash: 0.5 })], glowBlur: 140,
    bokeh: holidayBokeh(false),
    grain: 3.2,
  },
  dark: {
    base: [["#060b1c", 0], ["#0d1430", 0.6], ["#1a1530", 1]], angle: 180, blur: 240,
    lights: [L(0.0, 0.0, 0.44, "#16245a", 0.85), L(1.0, 0.04, 0.38, "#3a1838", 0.65), L(0.5, 1.08, 0.5, "#3a2a24", 0.7)],
    folds: [
      { pts: [[-0.05, 0.86], [0.25, 0.81], [0.55, 0.85], [0.82, 0.79], [1.05, 0.83]], fill: ["#1b2747", "#121a33"], angle: 180, rim: "#b8c8f0", rimA: 0.5, rimW: 4, rimBlur: 5, shadow: 0.35, shadowBlur: 70, blur: 6 },
      { pts: [[-0.05, 0.95], [0.35, 0.9], [0.7, 0.94], [1.05, 0.9]], fill: ["#22304f", "#161f3a"], angle: 180, rim: "#d6e0ff", rimA: 0.45, rimBlur: 4, shadow: 0.4, shadowBlur: 70, blur: 3 },
    ],
    glow: [L(0.12, 0.1, 0.16, "#7a4a20", 0.45, { squash: 0.5 }), L(0.88, 0.12, 0.16, "#6a2030", 0.45, { squash: 0.5 }), L(0.15, 0.86, 0.14, "#5a3a20", 0.4, { squash: 0.5 }), L(0.86, 0.86, 0.14, "#5a2440", 0.4, { squash: 0.5 })], glowBlur: 140,
    bokeh: holidayBokeh(true),
    vignette: "rgba(0,0,0,0.3)", grain: 3.8,
  },
};
