/**
 * The assistant orb, drawn by one small WebGL shader.
 *
 * There is a single hidden WebGL canvas for the whole app. Every orb on the
 * page (launcher, panel header, chat avatars, welcome) registers here with
 * its own 2D canvas; each frame the shader draws an orb into the shared
 * canvas and it's copied across with drawImage. So there's one GL context
 * however many orbs are showing.
 *
 * States never snap: each orb eases its uniforms (energy, speed, fill, tint)
 * toward the state's targets every frame, and speed is integrated into a
 * phase, so speeding up for "thinking" is smooth. "responding", "done" and
 * "error" also fire a one-off pulse (a shockwave, a flash, a shake).
 *
 * Orbs off screen, in a hidden tab, or marked `still` don't animate. Resting
 * orbs draw at ~30fps. Reduced motion draws one still frame per state.
 */

export type OrbState = "idle" | "listening" | "thinking" | "responding" | "done" | "error";

type Params = { energy: number; speed: number; fill: number; tint: number };

const TARGETS: Record<OrbState, Params> = {
  idle: { energy: 0.45, speed: 0.32, fill: 0, tint: 0 },
  listening: { energy: 0.62, speed: 0.6, fill: 0, tint: 0 },
  thinking: { energy: 1, speed: 1.85, fill: 1, tint: 0 },
  responding: { energy: 0.82, speed: 0.75, fill: 0, tint: 0 },
  done: { energy: 0.95, speed: 0.7, fill: 0, tint: 0 },
  error: { energy: 0.5, speed: 0.28, fill: 0, tint: 1 },
};
/** How strongly entering a state pulses (0 = no pulse). */
const PULSE: Partial<Record<OrbState, number>> = { responding: 0.55, done: 1 };

/** The canvas is this much bigger than the orb, so the glow can spill out. */
export const ORB_SPREAD = 1.5;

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
uniform float u_fill;    // thinking: how full of silk threads
uniform float u_tint;
uniform float u_pulse;   // seconds since the last pulse
uniform float u_pulseAmt;
uniform float u_shake;
uniform float u_seed;
uniform vec3 u_c1;       // deep theme color
uniform vec3 u_c2;       // its neighbour (violet, for blue)
uniform vec3 u_c3;       // near-white tint
uniform vec3 u_c4;       // bright variant

const float SPREAD = ${ORB_SPREAD.toFixed(2)};

mat3 rotY(float a) { float c = cos(a), s = sin(a); return mat3(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c); }
mat3 rotX(float a) { float c = cos(a), s = sin(a); return mat3(1.0, 0.0, 0.0, 0.0, c, s, 0.0, -s, c); }

// At rest: a smoky ribbon of light on the sphere (picture 1). A
// domain-warped field; the ribbon is a bright line where it crosses zero
// with a soft, wispy body trailing off one side.
vec3 ribbon(vec3 n, float k) {
  vec3 q = rotX(0.5 + 0.25 * sin(u_phase * 0.21)) * rotY(u_phase * 0.42 + u_seed) * n;
  vec3 w = q;
  w += 0.45 * sin(w.yzx * 1.7 + u_phase * vec3(0.53, 0.41, 0.67));
  w += 0.25 * sin(w.zxy * 2.9 - u_phase * vec3(0.37, 0.59, 0.45) + 1.3);
  float f = sin(w.x * 1.5 + w.y * 0.9 + u_phase * 0.3);
  float line = exp(-abs(f) * k);
  float wisp = 0.65 + 0.35 * sin(w.y * 7.0 + w.z * 4.0 - u_phase * 0.8);
  float body = exp(-max(f, 0.0) * 1.9) * smoothstep(-0.05, 0.08, f) * wisp;
  vec3 col = mix(u_c1, u_c2, 0.5 + 0.5 * sin(w.z * 1.8 + u_phase * 0.2)) * body * 1.0;
  col += mix(u_c4, u_c3, line) * line * 1.7;
  return col;
}

// Thinking: layered sheets of fine glowing threads through the volume
// (picture 2). Overlaps add up toward white.
vec3 threads(vec2 p, float z) {
  float freq = clamp(u_px * 0.3, 18.0, 120.0);
  float fine = smoothstep(80.0, 220.0, u_px);
  vec3 col = vec3(0.0);
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    vec3 s = vec3(p, z * (-0.8 + fi * 0.55));
    vec3 q = rotY(u_phase * (0.45 + 0.1 * fi) + fi * 1.7 + u_seed) * rotX(0.7 * fi + 0.3) * s;
    vec3 w = q * 1.25;
    w += 0.5 * sin(w.yzx * 1.6 + u_phase * vec3(0.5, 0.4, 0.6) + fi);
    w += 0.28 * sin(w.zxy * 2.4 - u_phase * vec3(0.33, 0.52, 0.41));
    float f = w.x + 0.6 * sin(w.y * 1.3 + fi * 2.0);
    float g = w.y * 1.2 + w.z;
    float band = sin(f * 2.1 + fi);
    float sheet = exp(-abs(band) * 4.5);
    float edge = exp(-abs(band) * 16.0);
    float strand = mix(1.0, 0.2 + 0.8 * pow(0.5 + 0.5 * sin(f * freq + g * 5.0), 2.0), fine);
    vec3 c = mix(u_c1, u_c2, 0.5 + 0.5 * sin(g * 0.9 + fi * 1.3 + u_phase * 0.2));
    col += c * sheet * strand * 0.6 + mix(u_c4, u_c3, 0.6) * edge * strand * 0.6;
  }
  return col;
}

void main() {
  vec2 p = v_uv * SPREAD;
  p += u_shake * vec2(sin(u_time * 63.0), cos(u_time * 47.0)) * 0.05;
  // a slow breath at rest
  p /= 1.0 + 0.012 * sin(u_time * 1.3) * (1.0 - u_fill);
  float d = length(p);
  float a = atan(p.y, p.x);
  float small = smoothstep(160.0, 50.0, u_px);

  // A soft dark core (no hard edge, no glass shine): the sphere's outline
  // comes from the light, as in the pictures, but it still reads on light
  // themes.
  float coreA = (1.0 - smoothstep(0.78, 1.03, d)) * 0.92;
  vec3 core = mix(vec3(0.008, 0.01, 0.025), u_c1 * 0.07, 0.6);

  vec3 light = vec3(0.0);
  if (d < 1.0) {
    float z = sqrt(1.0 - d * d);
    vec3 n = vec3(p, z);
    float limb = pow(1.0 - z, 1.3);
    // the light gathers into a crescent that slowly turns
    float cres = 0.12 + 0.88 * pow(0.5 + 0.5 * cos(a - u_phase * 0.3 - u_seed), 2.2);
    cres = mix(cres, 1.0, 0.45 * small);

    float k = mix(13.0, 8.0, small);
    vec3 rib = ribbon(n, k) + ribbon(vec3(p, -z), k) * 0.35;
    light += rib * (0.45 + 1.3 * limb) * mix(cres, 1.0, 0.35 * u_fill) * (0.55 + 0.8 * u_energy) * (1.0 - 0.45 * u_fill) * (1.0 + 0.6 * small);
    // the luminous edge
    light += mix(u_c1, u_c3, 0.3) * pow(1.0 - z, 2.2) * (0.9 + 0.8 * u_energy) * cres * (1.0 + 0.8 * small);

    if (u_fill > 0.01) {
      light += threads(p, z) * u_fill * (0.8 + 0.5 * limb) * (0.7 + 0.5 * u_energy);
    }
    light *= smoothstep(1.0, 0.97, d);
  }

  // outside: a soft bloom in the theme color
  float edgeFade = smoothstep(SPREAD, SPREAD * 0.78, d);
  float halo = exp(-max(d - 0.96, 0.0) * 6.5) * (0.1 + 0.45 * u_energy) * edgeFade;
  vec3 glow = mix(u_c1, u_c4, 0.4) * halo * (d > 0.9 ? 1.0 : smoothstep(0.6, 0.9, d));

  // pulse: a soft shockwave and a flash
  if (u_pulseAmt > 0.0 && u_pulse < 2.0) {
    float r = 1.0 + u_pulse * 0.8;
    float ring = exp(-pow((d - r) * 10.0, 2.0)) * exp(-u_pulse * 3.2) * u_pulseAmt * edgeFade;
    glow += mix(u_c4, u_c3, 0.5) * ring * 1.3;
    light += u_c3 * exp(-u_pulse * 5.0) * 0.4 * u_pulseAmt * (1.0 - d * 0.5) * step(d, 1.0);
  }

  // error: lean warm
  light = mix(light, vec3(1.0, 0.32, 0.3) * dot(light, vec3(0.35, 0.5, 0.15)) * 1.3, u_tint * 0.65);
  glow = mix(glow, vec3(1.0, 0.3, 0.28) * dot(glow, vec3(0.4)), u_tint * 0.6);

  light = light / (1.0 + light * 0.3); // soft tone-map so whites don't clip hard
  vec3 em = light + glow;
  float emA = clamp(max(em.r, max(em.g, em.b)), 0.0, 1.0);
  gl_FragColor = vec4(core * coreA + em, coreA + emA * (1.0 - coreA));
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
let palette: number[][] = [hsl(225, 0.95, 0.5), hsl(250, 0.9, 0.6), hsl(243, 0.65, 0.88), hsl(257, 0.9, 0.68)];
let themeObserver: MutationObserver | null = null;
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
    const names = ["u_px", "u_phase", "u_time", "u_energy", "u_fill", "u_tint", "u_pulse", "u_pulseAmt", "u_shake", "u_seed", "u_c1", "u_c2", "u_c3", "u_c4"];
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

function hsl(h: number, sat: number, l: number): number[] {
  const k = (n: number) => (n + h / 30) % 12;
  const a = sat * Math.min(l, 1 - l);
  return [0, 8, 4].map((n) => l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1)));
}
function toHsl([r, g, b]: [number, number, number]) {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  if (!d) return { h: 220, s: 0, l };
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: (h * 60 + 360) % 360, s, l };
}

/** The theme's own colors, in the pictures' narrow range: a deep accent, a
 * neighbour 25° along (violet, for blue), a near-white tint and a brighter
 * variant. A grey accent falls back to blue. */
function refreshPalette() {
  const acc = readAccent();
  const { h, s: sat } = acc ? toHsl(acc) : { h: 220, s: 1 };
  const hue = sat < 0.15 ? 225 : h;
  palette = [
    hsl(hue, 0.95, 0.5),
    hsl(hue + 25, 0.9, 0.6),
    hsl(hue + 18, 0.65, 0.88),
    hsl(hue + 32, 0.9, 0.68),
  ];
  for (const e of entries) e.dirty = true;
  kick();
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
  gl.uniform3fv(u.u_c1, palette[0]);
  gl.uniform3fv(u.u_c2, palette[1]);
  gl.uniform3fv(u.u_c3, palette[2]);
  gl.uniform3fv(u.u_c4, palette[3]);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  if (e.canvas.width !== px) e.canvas.width = e.canvas.height = px;
  e.ctx.clearRect(0, 0, px, px);
  // GL's origin is bottom-left: the orb sits in the bottom rows of the canvas.
  e.ctx.drawImage(canvas, 0, canvas.height - px, px, px, 0, 0, px, px);
  e.lastDraw = now;
  e.dirty = false;
}

function busy(e: Entry, now: number) {
  const tg = TARGETS[e.state];
  const settling = Math.abs(e.cur.energy - tg.energy) > 0.01 || Math.abs(e.cur.fill - tg.fill) > 0.01 || Math.abs(e.cur.tint - tg.tint) > 0.01;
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
  if (themeObserver || typeof window === "undefined") return;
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
  let pending = 0;
  themeObserver = new MutationObserver(() => {
    cancelAnimationFrame(pending);
    pending = requestAnimationFrame(refreshPalette);
  });
  themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "data-scene", "style", "class"] });
  refreshPalette();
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
  measure();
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
