/**
 * The assistant orb: a liquid-glass marble, drawn by one small WebGL shader.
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
const PULSE: Partial<Record<OrbState, number>> = { responding: 0.5, done: 1 };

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
uniform float u_fill;    // thinking: swirl
uniform float u_tint;    // error: warm
uniform float u_lean;    // listening: lean toward the input
uniform float u_pulse;   // seconds since the last splash
uniform float u_pulseAmt;
uniform float u_shake;
uniform float u_seed;

const float SPREAD = ${ORB_SPREAD.toFixed(2)};

float lum(vec3 c) { return dot(c, vec3(0.3, 0.55, 0.15)); }

void main() {
  vec2 p = v_uv * SPREAD;
  p += u_shake * vec2(sin(u_time * 63.0), cos(u_time * 47.0)) * 0.05;
  float d = length(p);
  float aa = 2.2 * SPREAD / u_px;
  float inA = smoothstep(1.0, 1.0 - aa, d);
  if (inA <= 0.0) { gl_FragColor = vec4(0.0); return; }
  float z = sqrt(max(1.0 - d * d, 0.0));
  float edge = 1.0 - z;

  // The liquid surface: it leans when listening, swirls when thinking.
  float tilt = -0.32 * u_lean + u_fill * 0.55 * sin(u_phase * 0.8 + u_seed) + 0.06 * sin(u_phase * 0.37 + u_seed);
  float c = cos(tilt), s = sin(tilt);
  vec2 q = vec2(c * p.x - s * p.y, s * p.x + c * p.y);
  float amp = 0.035 + 0.025 * u_energy + 0.02 * u_fill;
  float h = -0.04 - 0.1 * q.x * q.x;
  h += amp * sin(q.x * 3.1 + u_phase * 1.6 + u_seed);
  h += amp * 0.35 * sin(q.x * 5.2 - u_phase * 2.2);
  // splash: a ripple running out along the surface
  float splash = u_pulseAmt * exp(-u_pulse * 2.6) * step(0.0, 3.0 - u_pulse);
  float rx = sqrt(q.x * q.x + 0.02);
  h += splash * 0.1 * sin(rx * 11.0 - u_pulse * 16.0) * exp(-rx * 1.2);
  float sy = q.y - h;                      // > 0 above the surface
  float above = smoothstep(-0.015, 0.02, sy);

  // Top: a dark reflection, deepest up high, lifting toward the surface.
  vec3 capC = mix(vec3(0.13, 0.13, 0.15), vec3(0.012, 0.012, 0.016), smoothstep(0.0, 0.75, sy));
  capC += vec3(0.05) * smoothstep(0.75, 1.0, p.y) * (1.0 - smoothstep(0.92, 1.0, d));
  float capA = mix(0.82, 0.97, smoothstep(0.0, 0.45, sy));

  // Bottom: clear, so the blurred page shows through; milky toward the
  // bottom, with light gathered just under the surface.
  vec3 lowC = mix(vec3(0.42, 0.43, 0.46), vec3(0.97, 0.98, 1.0), exp(sy * 7.0));
  lowC = mix(lowC, vec3(0.78, 0.8, 0.84), 0.5 * smoothstep(0.55, 0.0, length(p - vec2(0.05, -0.45))));
  float lowA = 0.2 + 0.16 * smoothstep(-0.2, -0.95, p.y) + 0.3 * exp(sy * 8.0) * (1.0 - above);
  // thinking: caustics running through the liquid
  float caus = pow(0.5 + 0.5 * sin(q.x * 7.0 + 1.2 * sin(q.y * 5.0 + u_phase * 2.0) + u_phase * 2.4), 14.0);
  float causA = caus * 0.16 * u_fill * (1.0 - above) * smoothstep(-0.9, -0.05, sy);

  vec3 baseC = mix(lowC, capC, above);
  float baseA = mix(lowA, capA, above);
  vec3 col = baseC * baseA + vec3(causA);
  float a = baseA + causA * (1.0 - baseA);

  // The glass curving away at the edge shades the clear part.
  float shade = pow(edge, 2.2) * 0.42 * (1.0 - above);
  a = a + shade * (1.0 - a);

  // The rainbow where light splits at the surface: warm above, white in
  // the middle, blue below.
  float bw = 0.028 + 0.014 * u_energy + aa;
  float r = exp(-pow((sy - 0.032) / bw, 2.0));
  float g = exp(-pow(sy / bw, 2.0));
  float b = exp(-pow((sy + 0.034) / bw, 2.0));
  vec3 band = vec3(1.0 * r + 0.45 * g + 0.05 * b, 0.5 * r + 0.95 * g + 0.45 * b, 0.12 * r + 0.75 * g + 1.0 * b);
  float along = smoothstep(1.02, 0.15, abs(q.x + 0.12));
  float shimmer = 1.0 + 0.7 * u_fill * sin(q.x * 13.0 - u_phase * 5.0);
  float flash = 1.0 + 2.2 * splash;
  vec3 light = band * along * (0.55 + 0.75 * u_energy) * shimmer * flash;

  // Rim: a crisp bright line with a faint spectral fringe.
  float rimW = 0.012 + aa * 0.8;
  float rim = exp(-pow((1.0 - d) / rimW, 2.0));
  float ang = atan(p.y, p.x);
  vec3 rimC = mix(vec3(0.75, 0.82, 1.0), vec3(1.0, 0.86, 0.72), 0.5 + 0.5 * sin(ang * 2.0 + 1.0));
  light += rimC * rim * (0.55 + 0.35 * (1.0 - above));
  // a soft inner glow along the lower rim (light through the glass)
  light += vec3(0.9, 0.95, 1.0) * exp(-pow((1.0 - d) / 0.08, 2.0)) * 0.18 * (1.0 - above);
  // a small glint up top
  light += vec3(1.0) * exp(-pow(length((p - vec2(-0.1, 0.84)) * vec2(1.0, 2.6)) / 0.16, 2.0)) * 0.22;

  // error: lean warm
  light = mix(light, vec3(1.0, 0.35, 0.3) * lum(light) * 1.4, u_tint * 0.75);
  col = mix(col, vec3(0.35, 0.05, 0.04) * a, u_tint * 0.25 * above);

  col += light;
  a = a + clamp(lum(light), 0.0, 1.0) * (1.0 - a);
  gl_FragColor = vec4(col, a) * inA;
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
    const names = ["u_px", "u_phase", "u_time", "u_energy", "u_fill", "u_tint", "u_lean", "u_pulse", "u_pulseAmt", "u_shake", "u_seed"];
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
