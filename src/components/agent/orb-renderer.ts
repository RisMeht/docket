/**
 * The assistant orb, drawn by one small WebGL shader.
 *
 * There is a single hidden WebGL canvas for the whole app. Every orb on the
 * page (launcher, panel header, chat avatars, welcome) registers here with
 * its own 2D canvas; each frame the shader draws an orb into the shared
 * canvas and it's copied across with drawImage. So there's one GL context
 * however many orbs are showing.
 *
 * States never snap: each orb eases its uniforms (energy, speed, mesh, tint)
 * toward the state's targets every frame, and speed is integrated into a
 * phase, so speeding up for "thinking" is smooth. "responding", "done" and
 * "error" also fire a one-off pulse (a shockwave, a flash, a shake).
 *
 * Orbs off screen, in a hidden tab, or marked `still` don't animate. Resting
 * orbs draw at ~30fps. Reduced motion draws one still frame per state.
 */

export type OrbState = "idle" | "listening" | "thinking" | "responding" | "done" | "error";

type Params = { energy: number; speed: number; mesh: number; tint: number };

const TARGETS: Record<OrbState, Params> = {
  idle: { energy: 0.45, speed: 0.32, mesh: 0, tint: 0 },
  listening: { energy: 0.62, speed: 0.6, mesh: 0, tint: 0 },
  thinking: { energy: 1, speed: 1.85, mesh: 1, tint: 0 },
  responding: { energy: 0.82, speed: 0.75, mesh: 0, tint: 0 },
  done: { energy: 0.95, speed: 0.7, mesh: 0, tint: 0 },
  error: { energy: 0.5, speed: 0.28, mesh: 0, tint: 1 },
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
uniform float u_mesh;
uniform float u_tint;
uniform float u_pulse;   // seconds since the last pulse
uniform float u_pulseAmt;
uniform float u_shake;
uniform float u_seed;
uniform vec3 u_c1;
uniform vec3 u_c2;
uniform vec3 u_c3;
uniform vec3 u_c4;

const float PI = 3.14159265;
const float SPREAD = ${ORB_SPREAD.toFixed(2)};

vec3 pal(float t) {
  t = fract(t) * 4.0;
  vec3 a = mix(u_c1, u_c2, clamp(t, 0.0, 1.0));
  a = mix(a, u_c3, clamp(t - 1.0, 0.0, 1.0));
  a = mix(a, u_c4, clamp(t - 2.0, 0.0, 1.0));
  return mix(a, u_c1, clamp(t - 3.0, 0.0, 1.0));
}

mat3 rotY(float a) { float c = cos(a), s = sin(a); return mat3(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c); }
mat3 rotX(float a) { float c = cos(a), s = sin(a); return mat3(1.0, 0.0, 0.0, 0.0, c, s, 0.0, -s, c); }

float hash(float n) { return fract(sin(n * 91.3458) * 47453.5453); }

// Curling ribbons of light on a point of the sphere: a domain-warped field.
// Each ribbon is a sheet: a bright edge where the field crosses zero and a
// soft prismatic body fading off one side, like a fold of lit silk.
float sheet(float f, float k) {
  return exp(-abs(f) * k) + exp(-max(f, 0.0) * 2.6) * smoothstep(-0.04, 0.06, f) * 0.62;
}
vec3 ribbons(vec3 n, float k) {
  vec3 q = rotX(0.45 + 0.2 * sin(u_phase * 0.23)) * rotY(u_phase * 0.55 + u_seed) * n;
  vec3 w = q;
  w += 0.42 * sin(w.yzx * 1.9 + u_phase * vec3(0.61, 0.47, 0.73));
  w += 0.30 * sin(w.zxy * 2.6 - u_phase * vec3(0.39, 0.66, 0.52) + 1.7);
  float f1 = sin(w.x * 1.7 + w.y * 1.1 + u_phase * 0.35);
  float f2 = sin(w.y * 2.0 - w.z * 1.3 - u_phase * 0.28 + 2.1);
  float e1 = exp(-abs(f1) * k);
  float e2 = exp(-abs(f2) * k * 1.2);
  vec3 col = pal(0.1 * u_phase + w.z * 0.3 + f1 * 0.35) * sheet(f1, k);
  col += pal(0.1 * u_phase + w.x * 0.3 + 0.5 + f2 * 0.35) * sheet(f2, k * 1.2) * 0.8;
  // white-hot edges where the ribbons are brightest
  col += vec3(1.0) * (pow(e1, 5.0) * 0.6 + pow(e2, 6.0) * 0.4);
  return col;
}

// The wireframe shell that shows while thinking: wavy lat/long lines.
float mesh(vec3 n) {
  vec3 q = rotX(0.5) * rotY(u_phase * 0.9) * n;
  float lon = atan(q.x, q.z);
  float lat = asin(clamp(q.y, -1.0, 1.0));
  float wob = 0.05 * sin(lon * 4.0 + u_phase * 2.3) + 0.035 * sin(lat * 6.0 - u_phase * 1.7);
  float gx = abs(fract((lon + wob) * 14.0 / (2.0 * PI)) - 0.5);
  float gy = abs(fract((lat + wob) * 10.0 / PI) - 0.5);
  float w = 0.03 + 9.0 / u_px;
  return max(smoothstep(w, 0.0, gx), smoothstep(w, 0.0, gy));
}

void main() {
  vec2 p = v_uv * SPREAD;
  p += u_shake * vec2(sin(u_time * 63.0), cos(u_time * 47.0)) * 0.05;
  // a slow breath at rest
  p /= 1.0 + 0.012 * sin(u_time * 1.3) * (1.0 - u_mesh);
  float d = length(p);
  float aa = 2.4 * SPREAD / u_px;
  float a = atan(p.y, p.x);

  vec3 inside = vec3(0.0);
  float alphaIn = smoothstep(1.0, 1.0 - aa, d);
  if (d < 1.0) {
    float z = sqrt(1.0 - d * d);
    vec3 n = vec3(p, z);
    float fres = pow(1.0 - z, 2.4);

    // dark glass, with a tint of the palette deep inside
    vec3 base = mix(vec3(0.016, 0.018, 0.04), u_c1 * 0.1, 0.5 + 0.5 * n.y);
    // an inner swirl of color (slow)
    float sw = sin(a * 2.0 + d * 5.5 - u_phase * 0.9) * 0.5 + 0.5;
    vec3 swirl = mix(u_c2, u_c3, sw) * pow(1.0 - d, 1.4) * 0.42 * (0.6 + u_energy);

    // small orbs: broader, brighter ribbons so they still read at 24px
    float small = smoothstep(160.0, 50.0, u_px);
    float sharp = mix(14.0, 18.0, u_mesh) * (1.0 - 0.4 * small);
    vec3 front = ribbons(n, sharp);
    vec3 back = ribbons(vec3(p, -z), sharp) * 0.4;
    vec3 light = (front + back) * (0.5 + 0.9 * u_energy) * (1.0 - 0.35 * u_mesh) * (1.0 + 0.5 * small);

    // iridescent rim and a highlight
    vec3 rim = pal(a / (2.0 * PI) + 0.08 * u_phase) * fres * (0.75 + 0.6 * u_energy);
    rim += vec3(1.0) * pow(1.0 - z, 9.0) * 0.55;
    vec3 L = normalize(vec3(-0.45, 0.6, 0.66));
    float spec = pow(max(dot(n, normalize(L + vec3(0.0, 0.0, 1.0))), 0.0), 48.0) * 0.7;
    float sheen = smoothstep(0.5, 0.0, length((p - vec2(-0.28, 0.42)) * vec2(1.0, 1.6))) * 0.16;

    // thinking: mesh lines on the front (bright) and back (faint)
    vec3 grid = vec3(0.0);
    if (u_mesh > 0.01) {
      float m = mesh(n) * (0.55 + 0.45 * fres) + mesh(vec3(p, -z)) * 0.3;
      grid = pal(0.25 + n.y * 0.3 + 0.05 * u_phase) * m * u_mesh * 0.9;
      // a streak of white light racing round the edge
      float arc = pow(max(cos(a - u_phase * 2.6), 0.0), 30.0) * smoothstep(0.7, 1.0, d);
      grid += vec3(1.0) * arc * u_mesh * 0.9;
    }

    inside = base + swirl + light + rim + grid + vec3(spec + sheen);
  }

  // outside: bloom, plus the particle cloud while thinking
  vec3 glowC = mix(u_c1, u_c3, 0.5 + 0.5 * sin(a + u_phase * 0.4));
  float edge = smoothstep(SPREAD, SPREAD * 0.78, d);
  float halo = exp(-max(d - 1.0, 0.0) * 7.0) * (0.12 + 0.5 * u_energy) * edge;
  vec3 outside = glowC * halo;

  if (u_mesh > 0.01 && d > 0.98) {
    float dots = 0.0;
    for (int j = 0; j < 3; j++) {
      float fj = float(j);
      float rr = 1.1 + fj * 0.1 + 0.03 * sin(a * 4.0 + u_phase * (1.3 + fj * 0.4));
      float N = 34.0 + fj * 12.0;
      float ang = a + u_phase * (0.55 - fj * 0.22) + fj;
      float cell = floor(ang / (2.0 * PI) * N);
      float lc = fract(ang / (2.0 * PI) * N) - 0.5;
      float on = step(0.35, hash(cell + fj * 17.0 + u_seed));
      float tw = 0.5 + 0.5 * sin(u_time * 3.0 + hash(cell * 3.1) * 6.28);
      vec2 dp = vec2(lc * (2.0 * PI * rr / N), d - rr);
      float sz = 0.022 + 2.0 * SPREAD / u_px;
      dots += on * tw * smoothstep(sz, sz * 0.25, length(dp));
    }
    outside += pal(a / (2.0 * PI) + 0.1 * u_phase) * dots * u_mesh * edge * 1.3;
  }

  // pulse: a shockwave ring and a flash
  if (u_pulseAmt > 0.0 && u_pulse < 2.0) {
    float r = 1.0 + u_pulse * 0.85;
    float ring = exp(-pow((d - r) * 15.0, 2.0)) * exp(-u_pulse * 3.2) * u_pulseAmt * edge;
    outside += mix(pal(a / (2.0 * PI)), vec3(1.0), 0.45) * ring * 1.5;
    inside += vec3(1.0) * exp(-u_pulse * 5.5) * 0.45 * u_pulseAmt * (1.0 - d * 0.6);
  }

  // error: lean the whole thing warm
  float lum = dot(inside, vec3(0.3, 0.55, 0.15));
  inside = mix(inside, vec3(1.0, 0.32, 0.3) * (lum * 1.3 + 0.05), u_tint * 0.65);
  outside = mix(outside, vec3(1.0, 0.3, 0.28) * dot(outside, vec3(0.4)), u_tint * 0.6);

  inside = inside / (1.0 + inside * 0.35); // soft tone-map so whites don't clip hard
  float alphaOut = clamp(max(outside.r, max(outside.g, outside.b)), 0.0, 1.0);
  vec3 col = inside * alphaIn + outside * (1.0 - alphaIn);
  gl_FragColor = vec4(col, alphaIn + alphaOut * (1.0 - alphaIn));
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
let palette: number[][] = [hsl(225, 0.95, 0.58), hsl(187, 0.9, 0.6), hsl(267, 0.92, 0.62), hsl(237, 0.85, 0.74)];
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
    const names = ["u_px", "u_phase", "u_time", "u_energy", "u_mesh", "u_tint", "u_pulse", "u_pulseAmt", "u_shake", "u_seed", "u_c1", "u_c2", "u_c3", "u_c4"];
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

/** The theme's own colors: its accent, the two hues either side of it, and
 * a light tint, all pushed bright and saturated so the ribbons glow. A grey
 * accent falls back to the default blue/violet. */
function refreshPalette() {
  const acc = readAccent();
  const { h, s: sat } = acc ? toHsl(acc) : { h: 220, s: 1 };
  const hue = sat < 0.15 ? 225 : h;
  palette = [
    hsl(hue, 0.95, 0.58),
    hsl(hue - 38, 0.9, 0.6),
    hsl(hue + 42, 0.92, 0.62),
    hsl(hue + 12, 0.85, 0.74),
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
  gl.uniform1f(u.u_mesh, e.cur.mesh);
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
  const settling = Math.abs(e.cur.energy - tg.energy) > 0.01 || Math.abs(e.cur.mesh - tg.mesh) > 0.01 || Math.abs(e.cur.tint - tg.tint) > 0.01;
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
        mesh: ease(e.cur.mesh, tg.mesh, dt, tg.mesh > e.cur.mesh ? 3 : 4.5),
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
