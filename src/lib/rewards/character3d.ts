/*
 * Docket's characters: KayKit Adventurers 2.0 by Kay Lousberg (CC0, public
 * domain, www.kaylousberg.com), drawn with three.js.
 *
 * Every character in the pack shares one rig, so a head, top, legs, hat,
 * cape or held piece from any of them fits any other. Each part keeps its
 * own character's palette texture; colors (skin, hair, outfit) repaint
 * cells of that palette, keeping its painted light and shade.
 *
 * Pictures (cards, rows, the top bar) are rendered once per look on one
 * shared WebGL context and cached as images, so a page of fifty avatars
 * costs fifty draws, not fifty live scenes. The editor gets a live stage.
 * three.js loads only when the first character is drawn.
 */

import type * as T from "three";

export const CHARS = ["ranger", "rogue", "mage", "knight", "barbarian", "hooded"] as const;
export type Char = (typeof CHARS)[number];
export const HATS = ["wizard", "helmet", "visor", "bear"] as const;
export type Hat = (typeof HATS)[number];
export const PROPS = ["spellbook_open", "spellbook_closed", "mug_full", "wand", "staff", "shield_badge_color", "shield_round_color", "shield_square_color", "shield_spikes_color", "bow_withString", "sword_1handed"] as const;
export type Prop = (typeof PROPS)[number];
/** Pieces held in the left hand by default (shields, the bow). */
export const OFFHAND = new Set<Prop>(["shield_badge_color", "shield_round_color", "shield_square_color", "shield_spikes_color", "bow_withString"]);

export type Look = {
  head: Char;
  top: Char;
  legs: Char;
  hat: Hat | null;
  cape: Char | null;
  mask: boolean;
  quiver: boolean;
  hand: Prop | null;
  off: Prop | null;
  skin: string;
  hair: string;
  /** Repaints the top's main cloth; null keeps the painted color. */
  outfit: string | null;
};

const FILE: Record<Char, string> = { ranger: "ranger", rogue: "rogue", mage: "mage", knight: "knight", barbarian: "barbarian", hooded: "rogue_hooded" };
const PREFIX: Record<Char, string> = { ranger: "Ranger", rogue: "Rogue", mage: "Mage", knight: "Knight", barbarian: "Barbarian", hooded: "RogueHooded" };
const HAT_MESH: Record<Hat, [Char, string[]]> = { wizard: ["mage", ["Hat"]], helmet: ["knight", ["Helmet"]], visor: ["knight", ["Helmet", "HelmetVisor"]], bear: ["barbarian", ["BearHat"]] };
/** Which palette cell (row, col) is each character's main cloth. */
const CLOTH: Partial<Record<Char, [number, number][]>> = { ranger: [[0, 5], [0, 6]], rogue: [[1, 0]], hooded: [[1, 0]], mage: [[1, 0]], knight: [[0, 3]] };
const SKIN_CELL: [number, number] = [0, 0];
const HAIR_CELL: [number, number] = [0, 1];
const BASE = "/avatar/kaykit/";

type Three = typeof T & { GLTFLoader: new () => { loadAsync(u: string): Promise<{ scene: T.Group; animations: T.AnimationClip[] }> }; clone: (o: T.Object3D) => T.Object3D; RoomEnvironment: new () => T.Scene };
let lib: Promise<Three> | null = null;
function three(): Promise<Three> {
  lib ??= Promise.all([import("three"), import("three/examples/jsm/loaders/GLTFLoader.js"), import("three/examples/jsm/utils/SkeletonUtils.js"), import("three/examples/jsm/environments/RoomEnvironment.js")]).then(
    ([t, g, s, r]) => ({ ...t, GLTFLoader: g.GLTFLoader, clone: s.clone, RoomEnvironment: r.RoomEnvironment }) as unknown as Three
  );
  return lib;
}

const files = new Map<string, Promise<{ scene: T.Group; animations: T.AnimationClip[] }>>();
async function file(name: string) {
  const t = await three();
  let f = files.get(name);
  if (!f) {
    f = new t.GLTFLoader().loadAsync(`${BASE}${name}.glb`);
    files.set(name, f);
  }
  return f;
}

/* ------------------------------------------------------------ palettes */

const hexRgb = (h: string) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const textures = new Map<string, T.Texture>();

/** A character's palette with some cells repainted. */
async function palette(char: Char, paints: [[number, number], string][]): Promise<T.Texture | null> {
  const key = `${char}|${paints.map(([c, h]) => `${c}:${h}`).join(",")}`;
  const hit = textures.get(key);
  if (hit) return hit;
  const t = await three();
  const g = await file(FILE[char]);
  let src: T.Texture | null = null;
  g.scene.traverse((o) => {
    const m = (o as T.Mesh).material as T.MeshStandardMaterial | undefined;
    if (!src && m?.map) src = m.map;
  });
  const img = (src as T.Texture | null)?.image as (CanvasImageSource & { width: number; height: number }) | undefined;
  if (!img) return null;
  const cv = document.createElement("canvas");
  cv.width = img.width;
  cv.height = img.height;
  const cx = cv.getContext("2d", { willReadFrequently: true })!;
  cx.drawImage(img, 0, 0);
  const cw = cv.width / 8;
  const ch = cv.height / 4;
  for (const [[row, col], hex] of paints) {
    const [r, g2, b] = hexRgb(hex);
    const d = cx.getImageData(col * cw, row * ch, cw, ch);
    const px = d.data;
    let sum = 0;
    for (let i = 0; i < px.length; i += 4) sum += 0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2];
    const mean = Math.max(1, sum / (px.length / 4));
    for (let i = 0; i < px.length; i += 4) {
      const l = (0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2]) / mean;
      // Keep the painted ramp (light at the top, shade below), in the new color.
      const k = 0.55 + 0.45 * l;
      px[i] = Math.min(255, r * k);
      px[i + 1] = Math.min(255, g2 * k);
      px[i + 2] = Math.min(255, b * k);
    }
    cx.putImageData(d, col * cw, row * ch);
  }
  const tex = new t.CanvasTexture(cv);
  tex.colorSpace = t.SRGBColorSpace;
  tex.flipY = false;
  tex.magFilter = t.NearestFilter;
  tex.minFilter = t.LinearFilter;
  textures.set(key, tex);
  if (textures.size > 120) textures.delete(textures.keys().next().value!);
  return tex;
}

/* ------------------------------------------------------------- building */

const BODY = new Set(["Head", "Body", "ArmLeft", "ArmRight", "LegLeft", "LegRight"]);
const suffix = (name: string) => name.split("_").slice(1).join("_");

/** Puts a character together from its parts, posed. */
export async function buildCharacter(look: Look, pose = "Idle_A", time = 0.45): Promise<{ root: T.Object3D; mixer: T.AnimationMixer; clips: T.AnimationClip[] }> {
  const t = await three();
  const base = (await file(FILE[look.top])).scene;
  const root = t.clone(base);
  const bones: Record<string, T.Bone> = {};
  root.traverse((o) => {
    if ((o as T.Bone).isBone) bones[o.name] = o as T.Bone;
  });
  // Clear the base character's meshes; parts come in by slot below.
  const old: T.Object3D[] = [];
  root.traverse((o) => {
    if ((o as T.Mesh).isMesh) old.push(o);
  });
  const holder = old[0]?.parent ?? root;
  old.forEach((o) => o.parent?.remove(o));

  const wants: [Char, string[], [[number, number], string][]][] = [
    [look.head, ["Head"], [[SKIN_CELL, look.skin], [HAIR_CELL, look.hair]]],
    [look.top, ["Body", "ArmLeft", "ArmRight"], [[SKIN_CELL, look.skin], ...(look.outfit ? (CLOTH[look.top] ?? []).map((c) => [c, look.outfit!] as [[number, number], string]) : [])]],
    [look.legs, ["LegLeft", "LegRight"], [[SKIN_CELL, look.skin]]],
  ];
  if (look.hat) wants.push([HAT_MESH[look.hat][0], HAT_MESH[look.hat][1], []]);
  if (look.cape) wants.push([look.cape, ["Cape"], []]);
  if (look.mask) wants.push(["hooded", ["Mask"], []]);
  if (look.quiver) wants.push(["ranger", ["Quiver"], []]);

  for (const [char, parts, paints] of wants) {
    const src = t.clone((await file(FILE[char])).scene);
    const tex = paints.length ? await palette(char, paints) : null;
    const meshes: T.Mesh[] = [];
    src.traverse((o) => {
      if ((o as T.Mesh).isMesh && o.name.startsWith(PREFIX[char] + "_") && parts.includes(suffix(o.name))) meshes.push(o as T.Mesh);
    });
    for (const m of meshes) {
      if ((m as T.SkinnedMesh).isSkinnedMesh) {
        const sk = (m as T.SkinnedMesh).skeleton;
        sk.bones = sk.bones.map((b) => bones[b.name] ?? b);
      }
      if (tex) {
        const mat = ((m.material as T.MeshStandardMaterial).clone());
        mat.map = tex;
        m.material = mat;
      }
      m.frustumCulled = false;
      holder.add(m);
    }
  }
  for (const [prop, slot] of [[look.hand, "handslotr"], [look.off, "handslotl"]] as const) {
    if (!prop || !bones[slot]) continue;
    const p = (await file(prop)).scene.clone();
    bones[slot].add(p);
  }
  const anim = await file("anim");
  const mixer = new t.AnimationMixer(root);
  const clip = anim.animations.find((a) => a.name === pose) ?? anim.animations[0];
  if (clip) {
    mixer.clipAction(clip).play();
    mixer.setTime(time);
  }
  return { root, mixer, clips: anim.animations };
}

/* ------------------------------------------------------------ pictures */

export type Framing = "full" | "bust";
let shared: T.WebGLRenderer | null = null;

async function stageFor(t: Three, r: T.WebGLRenderer) {
  const s = new t.Scene();
  s.environment = new t.PMREMGenerator(r).fromScene(new t.RoomEnvironment(), 0.04).texture;
  s.environmentIntensity = 0.55;
  const key = new t.DirectionalLight(0xfff1e0, 2.4);
  key.position.set(2, 4, 3);
  const rim = new t.DirectionalLight(0xbcd6ff, 2.0);
  rim.position.set(-3, 3, -2);
  s.add(key, rim);
  return s;
}

/** Points a camera at a character. */
function frame(t: Three, root: T.Object3D, cam: T.PerspectiveCamera, framing: Framing) {
  root.updateMatrixWorld(true);
  // Framed on the body alone, so a tall hat or a staff doesn't shrink the
  // character: every look sits at the same size and place.
  const box = new t.Box3();
  root.traverse((o) => {
    if ((o as T.Mesh).isMesh && BODY.has(suffix(o.name))) box.expandByObject(o);
  });
  if (box.isEmpty()) box.setFromObject(root);
  const c = box.getCenter(new t.Vector3());
  const h = box.max.y - box.min.y;
  if (framing === "bust") {
    const y = box.min.y + h * 0.7;
    cam.position.set(c.x + h * 0.32, y + h * 0.06, c.z + h * 1.75);
    cam.lookAt(c.x, y - h * 0.02, c.z);
  } else {
    cam.position.set(c.x + h * 0.6, c.y + h * 0.24, c.z + h * 2.85);
    cam.lookAt(c.x, c.y - h * 0.01, c.z);
  }
}

const pictures = new Map<string, Promise<string>>();
const done = new Map<string, string>();
let queue: Promise<unknown> = Promise.resolve();
let sharedStage: T.Scene | null = null;

export const lookKey = (l: Look, framing: Framing) => `${framing}|${l.head}|${l.top}|${l.legs}|${l.hat}|${l.cape}|${+l.mask}|${+l.quiver}|${l.hand}|${l.off}|${l.skin}|${l.hair}|${l.outfit}`;

/** A picture already drawn, if there is one (so it shows without a flash). */
export const readyPicture = (look: Look, framing: Framing = "full") => done.get(lookKey(look, framing)) ?? null;

/** A transparent picture of a look, cached (object URL). */
export function picture(look: Look, framing: Framing = "full"): Promise<string> {
  const key = lookKey(look, framing);
  const hit = pictures.get(key);
  if (hit) return hit;
  const job = queue.then(async () => {
    const t = await three();
    if (!shared) {
      shared = new t.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
      shared.outputColorSpace = t.SRGBColorSpace;
      shared.toneMapping = t.ACESFilmicToneMapping;
      shared.toneMappingExposure = 1.05;
    }
    const r = shared;
    const W = framing === "bust" ? 384 : 448;
    const H = framing === "bust" ? 384 : 512;
    r.setPixelRatio(1);
    r.setSize(W, H, false);
    sharedStage ??= await stageFor(t, r);
    const s = sharedStage;
    const { root } = await buildCharacter(look);
    s.add(root);
    const cam = new t.PerspectiveCamera(24, W / H, 0.01, 100);
    frame(t, root, cam, framing);
    r.setClearColor(0x000000, 0);
    r.render(s, cam);
    const blob: Blob = await new Promise((ok) => r.domElement.toBlob((b) => ok(b!), "image/png"));
    s.remove(root);
    const url = URL.createObjectURL(blob);
    done.set(key, url);
    return url;
  }) as Promise<string>;
  // One failed drawing mustn't stop the ones after it.
  queue = job.catch(() => pictures.delete(key));
  pictures.set(key, job);
  if (pictures.size > 300) {
    const first = pictures.keys().next().value!;
    void pictures.get(first)?.then((u) => URL.revokeObjectURL(u), () => {});
    pictures.delete(first);
    done.delete(first);
  }
  return job;
}

/* ----------------------------------------------------------- the stage */

/** A live, idling character you can turn by dragging (the editor). */
export async function liveStage(canvas: HTMLCanvasElement, framing: Framing = "full") {
  const t = await three();
  const r = new t.WebGLRenderer({ canvas, antialias: true, alpha: true });
  r.outputColorSpace = t.SRGBColorSpace;
  r.toneMapping = t.ACESFilmicToneMapping;
  r.toneMappingExposure = 1.05;
  r.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  const s = await stageFor(t, r);
  const cam = new t.PerspectiveCamera(24, 1, 0.01, 100);
  const turn = new t.Group();
  s.add(turn);
  let cur: { root: T.Object3D; mixer: T.AnimationMixer } | null = null;
  let yaw = -0.35;
  let spin = 0;
  let pop = 1;
  let raf = 0;
  let last = performance.now();
  let visible = true;
  let seq = 0;

  const size = () => {
    const w = canvas.clientWidth || 1;
    const h = canvas.clientHeight || 1;
    r.setSize(w, h, false);
    cam.aspect = w / h;
    cam.updateProjectionMatrix();
  };
  const loop = () => {
    raf = 0;
    if (!visible || document.hidden) return;
    const now = performance.now();
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    cur?.mixer.update(dt);
    if (!dragging) {
      spin *= 0.92;
      yaw += spin;
      yaw += (-0.35 - yaw) * 0.02 * (Math.abs(spin) < 0.002 ? 1 : 0);
    }
    pop += (1 - pop) * 0.18;
    turn.rotation.y = yaw;
    turn.scale.setScalar(pop);
    r.render(s, cam);
    raf = requestAnimationFrame(loop);
  };
  const kick = () => {
    if (!raf) {
      last = performance.now();
      raf = requestAnimationFrame(loop);
    }
  };

  let dragging = false;
  let lx = 0;
  const down = (e: PointerEvent) => {
    dragging = true;
    lx = e.clientX;
    canvas.setPointerCapture(e.pointerId);
  };
  const move = (e: PointerEvent) => {
    if (!dragging) return;
    const dx = (e.clientX - lx) / 120;
    lx = e.clientX;
    yaw += dx;
    spin = dx * 0.6;
  };
  const up = () => {
    dragging = false;
  };
  canvas.addEventListener("pointerdown", down);
  canvas.addEventListener("pointermove", move);
  canvas.addEventListener("pointerup", up);
  canvas.addEventListener("pointercancel", up);
  const ro = new ResizeObserver(() => {
    size();
    kick();
  });
  ro.observe(canvas);
  const io = new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible) kick();
  });
  io.observe(canvas);
  const vis = () => kick();
  document.addEventListener("visibilitychange", vis);
  size();

  return {
    async set(look: Look, opts: { pose?: string; bounce?: boolean } = {}) {
      const mine = ++seq;
      const next = await buildCharacter(look, opts.pose ?? "Idle_A", 0);
      if (mine !== seq) return;
      if (cur) turn.remove(cur.root);
      cur = next;
      turn.add(next.root);
      frame(t, next.root, cam, framing);
      // Re-aim from the front so the turn doesn't change the framing.
      if (opts.bounce) pop = 0.94;
      kick();
    },
    dispose() {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", vis);
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerup", up);
      canvas.removeEventListener("pointercancel", up);
      r.dispose();
    },
  };
}
