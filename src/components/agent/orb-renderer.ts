/**
 * The assistant orb: a tinted glass bubble in the theme colors, drawn by one
 * small WebGL shader (after the reference video: color clouds inside,
 * rainbow streaks curving along the rim, a bright tinted edge).
 *
 * The look (Rishaan's reference): clear glass with a dark reflection across
 * the top, a wavy liquid "horizon" with a thin rainbow band where light
 * splits, and the page behind showing through the lower half (that part is
 * a real backdrop-filter blur under the canvas, see .orb-glass), a crisp rim
 * and a soft shadow under it. It's neutral, so it sits on every theme.
 *
 * There is a single hidden WebGL canvas for the whole app. Every orb on the
 * page registers here with its own 2D canvas; each frame the shader draws an
 * orb into the shared canvas and it's copied across with drawImage.
 *
 * States never snap: each orb eases its uniforms toward the state's targets
 * every frame, and speed is integrated into a phase. Resting: a gentle slosh.
 * Listening: the liquid leans toward the input. Thinking: it swirls, waves
 * grow, light shimmers through the band and caustics run through the liquid.
 * Responding / done: a splash ripple and a flash. Error: a shake, warm tint.
 *
 * Orbs off screen, in a hidden tab, or marked `still` don't animate. Resting
 * orbs draw at ~30fps. Reduced motion draws one still frame per state.
 */

export type OrbState = "idle" | "listening" | "thinking" | "responding" | "done" | "error";

type Params = { energy: number; speed: number; fill: number; tint: number; lean: number };

const TARGETS: Record<OrbState, Params> = {
  idle: { energy: 0.35, speed: 0.45, fill: 0, tint: 0, lean: 0 },
  listening: { energy: 0.65, speed: 0.7, fill: 0, tint: 0, lean: 1 },
  thinking: { energy: 1, speed: 1.6, fill: 1, tint: 0, lean: 0 },
  responding: { energy: 0.8, speed: 0.8, fill: 0, tint: 0, lean: 0 },
  done: { energy: 1, speed: 0.8, fill: 0, tint: 0, lean: 0 },
  error: { energy: 0.5, speed: 0.4, fill: 0, tint: 1, lean: 0 },
};
/** How strongly entering a state splashes (0 = no splash). */
const PULSE: Partial<Record<OrbState, number>> = { responding: 0.45, done: 1 };

/** The canvas is a touch bigger than the orb, for a clean antialiased rim. */
export const ORB_SPREAD = 1.08;

const VERT = `
attribute vec2 a_pos;
varying vec2 v_uv;
void main() { v_uv = a_pos; gl_Position = vec4(a_pos, 0.0, 1.0); }
`;

const FRAG = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 v_uv;
uniform float u_px;      // canvas size in pixels
uniform float u_phase;   // integrated speed
uniform float u_time;    // real seconds
uniform float u_energy;
uniform float u_fill;    // thinking: more, brighter streaks
uniform float u_tint;    // error: warm
uniform float u_lean;    // listening: turn toward the input
uniform float u_pulse;   // seconds since the last flash
uniform float u_pulseAmt;
uniform float u_shake;
uniform float u_seed;
uniform vec3 u_c1;       // deep theme color
uniform vec3 u_c2;       // neighbour (violet, for blue)
uniform vec3 u_c3;       // other neighbour (cyan, for blue)
uniform vec3 u_c4;       // warm accent (magenta, for blue)

const float SPREAD = ${ORB_SPREAD.toFixed(2)};

mat3 rotY(float a) { float c = cos(a), s = sin(a); return mat3(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c); }
mat3 rotX(float a) { float c = cos(a), s = sin(a); return mat3(1.0, 0.0, 0.0, 0.0, c, s, 0.0, -s, c); }
mat3 rotZ(float a) { float c = cos(a), s = sin(a); return mat3(c, s, 0.0, -s, c, 0.0, 0.0, 0.0, 1.0); }

// A thin rainbow along the line where f crosses zero: pink, white, cyan.
vec3 spectrum(float f, float w) {
  float r = exp(-pow((f - w * 0.9) / w, 2.0));
  float g = exp(-pow(f / w, 2.0));
  float b = exp(-pow((f + w * 0.9) / w, 2.0));
  return vec3(1.0 * r + 0.55 * g + 0.15 * b, 0.25 * r + 0.9 * g + 0.75 * b, 0.85 * r + 0.8 * g + 1.0 * b);
}

void main() {
  vec2 p = v_uv * SPREAD;
  p += u_shake * vec2(sin(u_time * 63.0), cos(u_time * 47.0)) * 0.05;
  float d = length(p);
  float aa = 2.2 * SPREAD / u_px;
  float inA = smoothstep(1.0, 1.0 - aa, d);
  if (inA <= 0.0) { gl_FragColor = vec4(0.0); return; }
  float z = sqrt(max(1.0 - d * d, 0.0));
  vec3 n = vec3(p, z);
  float fres = pow(1.0 - z, 1.6);

  // The sphere turns slowly (faster while thinking); listening turns it
  // toward the input.
  mat3 R = rotZ(0.35 * sin(u_phase * 0.21 + u_seed)) * rotX(0.6 + 0.3 * sin(u_phase * 0.17) - 0.4 * u_lean) * rotY(u_phase * 0.5 + u_seed);
  vec3 q = R * n;
  vec3 qb = R * vec3(p, -z);

  // Body: a deep wash of the theme color, darker in the middle and
  // brighter toward the rim, with soft color clouds drifting inside.
  vec3 w = q * 1.3;
  w += 0.5 * sin(w.yzx * 1.4 + u_phase * vec3(0.31, 0.27, 0.35));
  float cl1 = 0.5 + 0.5 * sin(w.x * 1.6 + w.y * 0.8);
  float cl2 = 0.5 + 0.5 * sin(w.z * 1.7 - w.x * 0.9 + 2.0);
  // deep and saturated, like the video: near-black in the middle, the
  // theme color toward the rim, its neighbour glowing low on one side
  vec3 deep = u_c1 * 0.5 + vec3(0.18, 0.2, 0.26);
  vec3 col = mix(deep, u_c1 * 0.85, smoothstep(0.1, 1.0, d));
  col = mix(col, u_c2 * 0.9, smoothstep(0.2, 1.0, dot(p, normalize(vec2(0.7, -0.7)))) * 0.75);
  col = mix(col, u_c2 * 0.8, smoothstep(0.55, 1.0, cl1) * (0.25 + 0.55 * fres));
  col = mix(col, u_c1 * 0.9, smoothstep(0.6, 1.0, cl2) * (0.2 + 0.6 * fres));
  // the rim glows in the theme colors (cyan side and warm side)
  float side = 0.5 + 0.5 * dot(normalize(p + 0.0001), normalize(vec2(-0.8, 0.5)));
  vec3 rimC = mix(u_c4, u_c3, side);
  col += rimC * fres * (0.45 + 0.3 * u_energy);
  col += u_c1 * pow(1.0 - z, 4.0) * 0.6;

  // Rainbow streaks: thin bands curving over the sphere, front and back.
  float k = 0.055 + aa * 0.7 + 0.012 * u_fill;
  float f1 = q.y + 0.35 * sin(q.x * 2.2 + u_phase * 0.6) + 0.15;
  float f2 = q.x * 0.8 - q.z * 0.6 + 0.3 * sin(q.y * 2.6 - u_phase * 0.5);
  float f3 = qb.y + 0.3 * sin(qb.x * 2.0 - u_phase * 0.4) - 0.1;
  float edgeBoost = 0.35 + 1.2 * pow(1.0 - z, 1.4);
  vec3 streak = spectrum(f1, k) * (0.6 + 0.5 * u_energy);
  streak += spectrum(f2, k * 0.9) * (0.25 + 0.75 * u_fill);
  streak += spectrum(f3, k * 1.3) * 0.35;
  // a soft bright sheen beside the main streak (light caught in the glass)
  streak += mix(u_c3, vec3(1.0), 0.5) * exp(-max(f1, 0.0) * 6.0) * smoothstep(-0.02, 0.05, f1) * 0.18 * (0.5 + u_energy);
  col += streak * edgeBoost * (0.75 + 0.25 * u_fill);

  // Highlight up top-left.
  col += vec3(1.0) * exp(-pow(length((p - vec2(-0.3, 0.48)) * vec2(1.0, 1.7)) / 0.3, 2.0)) * 0.55;
  col += vec3(1.0) * exp(-pow(length(p - vec2(-0.43, 0.55)) / 0.07, 2.0)) * 0.8;
  col += mix(u_c3, vec3(1.0), 0.5) * exp(-pow((d - 0.78) / 0.12, 2.0)) * smoothstep(0.0, -0.8, p.y) * 0.5;
  col += vec3(1.0) * pow(1.0 - z, 10.0) * 0.25;

  // done / responding: a flash and a brighter rim
  float flash = u_pulseAmt * exp(-u_pulse * 3.5);
  col += mix(rimC, vec3(1.0), 0.5) * flash * (0.25 + 0.9 * fres);

  // error: lean warm
  float lum = dot(col, vec3(0.3, 0.55, 0.15));
  col = mix(col, vec3(1.0, 0.33, 0.28) * (lum * 1.3 + 0.05), u_tint * 0.7);

  col = col / (1.0 + col * 0.25);
  // Tinted glass: mostly opaque in the theme wash, thinner in the middle
  // so the blurred page reads through.
  float a = mix(0.5, 0.97, fres);
  a = max(a, clamp(dot(streak, vec3(0.33)), 0.0, 1.0));
  gl_FragColor = vec4(col * a, a) * inA;
}
`;

type Entry = {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  state: OrbState;
  cur: Params;
  phase: number;
  pulseAt: number;
  pulseAmt: number;
  shakeAt: number;
  seed: number;
  still: boolean;
  visible: boolean;
  dirty: boolean;
  lastDraw: number;
  px: number;
  io: IntersectionObserver;
  ro: ResizeObserver;
};

type GL = {
  gl: WebGLRenderingContext;
  canvas: HTMLCanvasElement;
  u: Record<string, WebGLUniformLocation | null>;
};


let glState: GL | null | undefined;
const entries = new Set<Entry>();
let raf = 0;
let last = 0;
let ready = false;
let palette: number[][] = [hsl(228, 0.95, 0.52), hsl(262, 0.9, 0.6), hsl(195, 0.95, 0.6), hsl(300, 0.9, 0.62)];

function hsl(h: number, sat: number, l: number): number[] {
  const k = (n: number) => (((n + h / 30) % 12) + 12) % 12;
  const a = sat * Math.min(l, 1 - l);
  return [0, 8, 4].map((n) => l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1)));
}
function toHsl([r, g, b]: [number, number, number]) {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  if (!d) return { h: 228, s: 0, l };
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: (h * 60 + 360) % 360, s, l };
}
/** Reads the theme accent (any CSS color syntax) as 0-1 RGB. */
function readAccent(): [number, number, number] | null {
  const raw = getComputedStyle(document.documentElement).getPropertyValue("--accent").trim();
  if (!raw) return null;
  const c = document.createElement("canvas");
  c.width = c.height = 1;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  ctx.fillStyle = "#000";
  ctx.fillStyle = raw;
  ctx.fillRect(0, 0, 1, 1);
  const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
  return [r / 255, g / 255, b / 255];
}
/** The theme's colors in the video's arrangement: a deep accent, a
 * neighbour on each side (violet and cyan, for blue) and a warm one
 * further round (magenta, for blue). A grey accent falls back to blue. */
function refreshPalette() {
  const acc = readAccent();
  const { h, s: sat } = acc ? toHsl(acc) : { h: 228, s: 1 };
  const hue = sat < 0.15 ? 228 : h;
  palette = [hsl(hue, 0.95, 0.52), hsl(hue + 34, 0.9, 0.6), hsl(hue - 33, 0.95, 0.6), hsl(hue + 72, 0.9, 0.62)];
  for (const e of entries) e.dirty = true;
  kick();
}
let reduced = false;

function compile(gl: WebGLRenderingContext, type: number, src: string) {
  const s = gl.createShader(type);
  if (!s) return null;
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    if (process.env.NODE_ENV !== "production") console.warn("orb shader:", gl.getShaderInfoLog(s));
    return null;
  }
  return s;
}

function initGL(): GL | null {
  if (glState !== undefined) return glState;
  glState = null;
  try {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl", { premultipliedAlpha: true, alpha: true, antialias: false, preserveDrawingBuffer: false, powerPreference: "low-power" });
    if (!gl) return null;
    const vs = compile(gl, gl.VERTEX_SHADER, VERT);
    const fs = compile(gl, gl.FRAGMENT_SHADER, FRAG);
    if (!vs || !fs) return null;
    const prog = gl.createProgram()!;
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
    gl.useProgram(prog);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, "a_pos");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const names = ["u_px", "u_phase", "u_time", "u_energy", "u_fill", "u_tint", "u_lean", "u_pulse", "u_pulseAmt", "u_shake", "u_seed", "u_c1", "u_c2", "u_c3", "u_c4"];
    const u = Object.fromEntries(names.map((n) => [n, gl.getUniformLocation(prog, n)]));
    canvas.addEventListener("webglcontextlost", (e) => {
      e.preventDefault();
      glState = null;
      for (const en of entries) en.canvas.parentElement?.setAttribute("data-fallback", "");
    });
    glState = { gl, canvas, u };
    return glState;
  } catch {
    return null;
  }
}

function ease(cur: number, target: number, dt: number, rate: number) {
  return cur + (target - cur) * (1 - Math.exp(-dt * rate));
}

function draw(e: Entry, g: GL, now: number) {
  const { gl, canvas, u } = g;
  const px = e.px;
  if (!px) return;
  if (canvas.width < px || canvas.height < px) {
    canvas.width = Math.max(canvas.width, px);
    canvas.height = Math.max(canvas.height, px);
  }
  gl.viewport(0, 0, px, px);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  const t = now / 1000;
  const pulse = (now - e.pulseAt) / 1000;
  gl.uniform1f(u.u_px, px);
  gl.uniform1f(u.u_phase, e.phase);
  gl.uniform1f(u.u_time, reduced ? 0 : t);
  gl.uniform1f(u.u_energy, e.cur.energy);
  gl.uniform1f(u.u_fill, e.cur.fill);
  gl.uniform1f(u.u_tint, e.cur.tint);
  gl.uniform1f(u.u_pulse, reduced ? 9 : pulse);
  gl.uniform1f(u.u_pulseAmt, e.pulseAmt);
  gl.uniform1f(u.u_shake, reduced ? 0 : Math.max(0, 1 - (now - e.shakeAt) / 420) ** 2);
  gl.uniform1f(u.u_seed, e.seed);
  gl.uniform1f(u.u_lean, e.cur.lean);
  gl.uniform3fv(u.u_c1, palette[0]);
  gl.uniform3fv(u.u_c2, palette[1]);
  gl.uniform3fv(u.u_c3, palette[2]);
  gl.uniform3fv(u.u_c4, palette[3]);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  if (e.canvas.width !== px) e.canvas.width = e.canvas.height = px;
  e.ctx.clearRect(0, 0, px, px);
  // GL's origin is bottom-left: the orb sits in the bottom rows of the canvas.
  e.ctx.drawImage(canvas, 0, canvas.height - px, px, px, 0, 0, px, px);
  // Until its first frame, the orb shows the CSS stand-in (not a blank disc).
  if (!e.lastDraw) e.canvas.parentElement?.setAttribute("data-drawn", "");
  e.lastDraw = now;
  e.dirty = false;
}

function busy(e: Entry, now: number) {
  const tg = TARGETS[e.state];
  const settling = Math.abs(e.cur.energy - tg.energy) > 0.01 || Math.abs(e.cur.fill - tg.fill) > 0.01 || Math.abs(e.cur.tint - tg.tint) > 0.01 || Math.abs(e.cur.lean - tg.lean) > 0.01;
  return e.state !== "idle" || settling || now - e.pulseAt < 1500;
}

function frame(now: number) {
  raf = 0;
  const dt = Math.min(0.1, last ? (now - last) / 1000 : 0.016);
  last = now;
  const g = glState;
  if (!g || document.hidden) return;
  let any = false;
  for (const e of entries) {
    if (!e.visible) continue;
    const tg = TARGETS[e.state];
    if (reduced) {
      e.cur = { ...tg };
    } else {
      e.cur = {
        energy: ease(e.cur.energy, tg.energy, dt, 3.2),
        speed: ease(e.cur.speed, tg.speed, dt, 2.2),
        fill: ease(e.cur.fill, tg.fill, dt, tg.fill > e.cur.fill ? 2.6 : 3.5),
        tint: ease(e.cur.tint, tg.tint, dt, 5),
        lean: ease(e.cur.lean, tg.lean, dt, 3),
      };
      if (!e.still) e.phase += e.cur.speed * dt;
    }
    const animating = !reduced && !e.still;
    if (animating) any = true;
    // Resting orbs draw at ~30fps; anything changing draws every frame.
    const due = e.dirty || (animating && (busy(e, now) || now - e.lastDraw > 32));
    if (due) draw(e, g, now);
  }
  if (any) raf = requestAnimationFrame(frame);
}

function kick() {
  if (!raf && typeof window !== "undefined") raf = requestAnimationFrame(frame);
}

function setup() {
  if (ready || typeof window === "undefined") return;
  ready = true;
  let pendingPalette = 0;
  new MutationObserver(() => {
    cancelAnimationFrame(pendingPalette);
    pendingPalette = requestAnimationFrame(refreshPalette);
  }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "data-scene", "style", "class"] });
  refreshPalette();
  const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
  reduced = mq.matches;
  mq.addEventListener("change", () => {
    reduced = mq.matches;
    for (const e of entries) e.dirty = true;
    kick();
  });
  document.addEventListener("visibilitychange", () => {
    last = 0;
    kick();
  });
}

export type OrbHandle = { setState: (s: OrbState) => void; setStill: (still: boolean) => void; dispose: () => void };

/** Registers an orb's canvas. Returns null when WebGL isn't available (the
 * caller shows the CSS fallback). */
export function registerOrb(canvas: HTMLCanvasElement, box: HTMLElement, state: OrbState, still: boolean): OrbHandle | null {
  const g = initGL();
  const ctx = canvas.getContext("2d");
  if (!g || !ctx) return null;
  setup();
  const measure = () => {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const px = Math.max(8, Math.round(box.clientWidth * ORB_SPREAD * dpr));
    if (px !== e.px) {
      e.px = px;
      e.dirty = true;
      kick();
    }
  };
  const io = new IntersectionObserver(([en]) => {
    e.visible = en.isIntersecting;
    if (e.visible) {
      e.dirty = true;
      kick();
    }
  });
  const ro = new ResizeObserver(measure);
  const e: Entry = {
    canvas,
    ctx,
    state,
    cur: { ...TARGETS[state] },
    phase: Math.random() * 40,
    pulseAt: -1e9,
    pulseAmt: 0,
    shakeAt: -1e9,
    seed: Math.random() * 6.28,
    still,
    visible: false,
    dirty: true,
    lastDraw: 0,
    px: 0,
    io,
    ro,
  };
  entries.add(e);
  io.observe(box);
  ro.observe(box);
  // Draw on the very next frame when it's already on screen, instead of
  // waiting a frame or two for the observer's first report.
  const r = box.getBoundingClientRect();
  e.visible = r.width > 0 && r.bottom > 0 && r.right > 0 && r.top < window.innerHeight && r.left < window.innerWidth;
  measure();
  kick();
  return {
    setState(s) {
      if (s === e.state) return;
      e.state = s;
      const amt = PULSE[s];
      if (amt) {
        e.pulseAt = performance.now();
        e.pulseAmt = amt;
      }
      if (s === "error") e.shakeAt = performance.now();
      e.dirty = true;
      kick();
    },
    setStill(v) {
      e.still = v;
      e.dirty = true;
      kick();
    },
    dispose() {
      io.disconnect();
      ro.disconnect();
      entries.delete(e);
    },
  };
}
