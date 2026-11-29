/*
 * The orb's drawing engine, shared by the page (orb-renderer.ts) and the
 * worker that draws it off the main thread (orb-worker.ts). Nothing here
 * touches the DOM: it gets 2D contexts to draw into and is told about
 * size, visibility, theme colors and state.
 */

export type OrbState = "idle" | "listening" | "thinking" | "responding" | "done" | "error";

export type Params = { energy: number; speed: number; fill: number; tint: number; lean: number };

export const TARGETS: Record<OrbState, Params> = {
  idle: { energy: 0.35, speed: 0.45, fill: 0, tint: 0, lean: 0 },
  listening: { energy: 0.65, speed: 0.7, fill: 0, tint: 0, lean: 1 },
  thinking: { energy: 1, speed: 1.6, fill: 1, tint: 0, lean: 0 },
  responding: { energy: 0.8, speed: 0.8, fill: 0, tint: 0, lean: 0 },
  done: { energy: 1, speed: 0.8, fill: 0, tint: 0, lean: 0 },
  error: { energy: 0.5, speed: 0.4, fill: 0, tint: 1, lean: 0 },
};
/** How strongly entering a state splashes (0 = no splash). */
export const PULSE: Partial<Record<OrbState, number>> = { responding: 0.45, done: 1 };

/** The canvas is a touch bigger than the orb, for a clean antialiased rim. */
export const ORB_SPREAD = 1.08;

export const VERT = `
attribute vec2 a_pos;
varying vec2 v_uv;
void main() { v_uv = a_pos; gl_Position = vec4(a_pos, 0.0, 1.0); }
`;

export const FRAG = `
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

export function hsl(h: number, sat: number, l: number): number[] {
  const k = (n: number) => (((n + h / 30) % 12) + 12) % 12;
  const a = sat * Math.min(l, 1 - l);
  return [0, 8, 4].map((n) => l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1)));
}

type Ctx2D = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
type AnyCanvas = HTMLCanvasElement | OffscreenCanvas;

type GL = {
  gl: WebGLRenderingContext;
  canvas: AnyCanvas;
  u: Record<string, WebGLUniformLocation | null>;
};

export type OrbInit = { state: OrbState; still: boolean; px: number; visible: boolean };

type Entry = {
  id: number;
  ctx: Ctx2D;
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
};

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

/** The shared WebGL canvas and program, or null when WebGL isn't there. */
export function createGL(canvas: AnyCanvas, onLost: () => void): GL | null {
  try {
    const gl = canvas.getContext("webgl", { premultipliedAlpha: true, alpha: true, antialias: false, preserveDrawingBuffer: false, powerPreference: "low-power" }) as WebGLRenderingContext | null;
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
    (canvas as HTMLCanvasElement).addEventListener("webglcontextlost", (e) => {
      e.preventDefault();
      onLost();
    });
    return { gl, canvas, u };
  } catch {
    return null;
  }
}

function ease(cur: number, target: number, dt: number, rate: number) {
  return cur + (target - cur) * (1 - Math.exp(-dt * rate));
}

function busy(e: Entry, now: number) {
  const tg = TARGETS[e.state];
  const settling = Math.abs(e.cur.energy - tg.energy) > 0.01 || Math.abs(e.cur.fill - tg.fill) > 0.01 || Math.abs(e.cur.tint - tg.tint) > 0.01 || Math.abs(e.cur.lean - tg.lean) > 0.01;
  return e.state !== "idle" || settling || now - e.pulseAt < 1500;
}

type Scheduler = { frame: (cb: (now: number) => void) => number; cancelFrame: (id: number) => void; now: () => number };

/**
 * Every orb on the page, drawn by one GL program into a shared canvas and
 * copied into each orb's own canvas. States never snap: uniforms ease toward
 * the state's targets and speed is integrated into a phase. Orbs off screen,
 * in a hidden tab, or `still` don't animate. Anything changing draws every
 * frame; resting orbs draw on a slower cadence (`restMs`), on a timer rather
 * than asking for every frame.
 */
export class OrbEngine {
  private entries = new Map<number, Entry>();
  private raf = 0;
  private restTimer: ReturnType<typeof setTimeout> | 0 = 0;
  private last = 0;
  palette: number[][] = [hsl(228, 0.95, 0.52), hsl(262, 0.9, 0.6), hsl(195, 0.95, 0.6), hsl(300, 0.9, 0.62)];
  reduced = false;
  hidden = false;
  restMs = 33;

  constructor(private g: GL, private sched: Scheduler, private onDrawn: (id: number) => void) {}

  add(id: number, ctx: Ctx2D, init: OrbInit) {
    this.entries.set(id, {
      id,
      ctx,
      state: init.state,
      cur: { ...TARGETS[init.state] },
      phase: Math.random() * 40,
      pulseAt: -1e9,
      pulseAmt: 0,
      shakeAt: -1e9,
      seed: Math.random() * 6.28,
      still: init.still,
      visible: init.visible,
      dirty: true,
      lastDraw: 0,
      px: init.px,
    });
    this.kick();
  }
  remove(id: number) {
    this.entries.delete(id);
  }
  private update(id: number, fn: (e: Entry) => void) {
    const e = this.entries.get(id);
    if (!e) return;
    fn(e);
    this.kick();
  }
  setState(id: number, s: OrbState) {
    this.update(id, (e) => {
      if (s === e.state) return;
      e.state = s;
      const amt = PULSE[s];
      const now = this.sched.now();
      if (amt) {
        e.pulseAt = now;
        e.pulseAmt = amt;
      }
      if (s === "error") e.shakeAt = now;
      e.dirty = true;
    });
  }
  setStill(id: number, v: boolean) {
    this.update(id, (e) => {
      e.still = v;
      e.dirty = true;
    });
  }
  setPx(id: number, px: number) {
    this.update(id, (e) => {
      if (px === e.px) return;
      e.px = px;
      e.dirty = true;
    });
  }
  setVisible(id: number, v: boolean) {
    this.update(id, (e) => {
      e.visible = v;
      if (v) e.dirty = true;
    });
  }
  /** Theme colors, reduced motion or a tab coming back: redraw everything. */
  refresh() {
    for (const e of this.entries.values()) e.dirty = true;
    this.last = 0;
    this.kick();
  }

  kick() {
    if (this.raf) return;
    // A state change mid-rest draws on the next frame, not after the timer.
    if (this.restTimer) {
      clearTimeout(this.restTimer);
      this.restTimer = 0;
    }
    this.raf = this.sched.frame(this.frame);
  }

  private frame = (now: number) => {
    this.raf = 0;
    const dt = Math.min(0.1, this.last ? (now - this.last) / 1000 : 0.016);
    this.last = now;
    if (this.hidden) return;
    let any = false;
    let active = false;
    for (const e of this.entries.values()) {
      if (!e.visible) continue;
      const tg = TARGETS[e.state];
      if (this.reduced) {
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
      const animating = !this.reduced && !e.still;
      if (!animating) {
        if (e.dirty) this.draw(e, now);
        continue;
      }
      any = true;
      const moving = busy(e, now);
      if (moving) active = true;
      if (e.dirty || moving || now - e.lastDraw >= this.restMs - 4) this.draw(e, now);
    }
    if (!any) return;
    if (active) this.raf = this.sched.frame(this.frame);
    else
      this.restTimer = setTimeout(() => {
        this.restTimer = 0;
        this.raf = this.sched.frame(this.frame);
      }, this.restMs);
  };

  private draw(e: Entry, now: number) {
    const { gl, canvas, u } = this.g;
    const px = e.px;
    if (!px) return;
    if (canvas.width < px || canvas.height < px) {
      canvas.width = Math.max(canvas.width, px);
      canvas.height = Math.max(canvas.height, px);
    }
    gl.viewport(0, 0, px, px);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    const reduced = this.reduced;
    const pulse = (now - e.pulseAt) / 1000;
    gl.uniform1f(u.u_px, px);
    gl.uniform1f(u.u_phase, e.phase);
    gl.uniform1f(u.u_time, reduced ? 0 : now / 1000);
    gl.uniform1f(u.u_energy, e.cur.energy);
    gl.uniform1f(u.u_fill, e.cur.fill);
    gl.uniform1f(u.u_tint, e.cur.tint);
    gl.uniform1f(u.u_pulse, reduced ? 9 : pulse);
    gl.uniform1f(u.u_pulseAmt, e.pulseAmt);
    gl.uniform1f(u.u_shake, reduced ? 0 : Math.max(0, 1 - (now - e.shakeAt) / 420) ** 2);
    gl.uniform1f(u.u_seed, e.seed);
    gl.uniform1f(u.u_lean, e.cur.lean);
    gl.uniform3fv(u.u_c1, this.palette[0]);
    gl.uniform3fv(u.u_c2, this.palette[1]);
    gl.uniform3fv(u.u_c3, this.palette[2]);
    gl.uniform3fv(u.u_c4, this.palette[3]);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    const out = e.ctx.canvas;
    if (out.width !== px) out.width = out.height = px;
    e.ctx.clearRect(0, 0, px, px);
    // GL's origin is bottom-left: the orb sits in the bottom rows of the canvas.
    e.ctx.drawImage(canvas, 0, canvas.height - px, px, px, 0, 0, px, px);
    if (!e.lastDraw) this.onDrawn(e.id);
    e.lastDraw = now;
    e.dirty = false;
  }
}
