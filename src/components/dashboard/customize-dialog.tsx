"use client";

import { memo, useEffect, useRef, useState } from "react";
import { Check, X, Palette, LayoutDashboard, BarChart3, AlertTriangle, Star, Sun, Moon, ImagePlus, Loader2, RefreshCw, Lock, Sparkles } from "@/components/icons";
import { toast } from "sonner";
import { DialogClose } from "@radix-ui/react-dialog";
import { AnimatePresence, motion } from "framer-motion";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { useTheme, SCENES, type Scene } from "@/components/theme-provider";
import { useRewards } from "@/lib/use-rewards";
import { SCENE_PRICES } from "@/lib/rewards/catalog";
import { extractThemeFromImage, customBackgroundStyle, BLENDS } from "@/lib/image-theme";
import { useDashboardWidgets } from "@/lib/dashboard-widgets";
import { cn } from "@/lib/utils";
import { SlidingSegment } from "@/components/ui/sliding-segment";
import { ACCENT_SWATCHES, getAccent, getStill, setAccent, setStill } from "@/lib/appearance-prefs";

const SCENE_GROUPS = [
  { name: "Quiet", note: "Soft landscapes and changing light." },
  { name: "Cinematic", note: "Deep colour, city light, and scale." },
  { name: "Living", note: "Organic forms and brighter colour." },
].map((group) => ({ ...group, scenes: SCENES.filter((scene) => scene.group === group.name) }));

const WIDGET_ROWS: { key: "missingAlerts" | "starred" | "stats" | "progress"; label: string; description: string }[] = [
  { key: "progress", label: "Progress", description: "Level, streak and daily quests (Rewards)" },
  { key: "stats", label: "Quick stats", description: "Due today, missing, and completed-this-week counts" },
  { key: "missingAlerts", label: "Missing work", description: "Banner listing overdue submissions" },
  { key: "starred", label: "Starred", description: "Your starred assignments and tasks" },
];

/** Pre-rendered scene pictures (scripts/scene-thumbs.mjs). Live SVG scenes
 * here meant every theme click re-drew 17 detailed scenes inside the
 * window, which Chrome showed half-drawn (the white flashes). */
const sceneImage = (id: string, mode: "light" | "dark", tall = false) => `/scenes/${id}-${mode}${tall ? "-tall" : ""}.webp`;

/** A scene tile: a picture of the real scene. */
const SceneTile = memo(function SceneTile({ id, label, active, mode, onPick, price }: { id: Exclude<Scene, "custom">; label: string; active: boolean; mode: "light" | "dark"; onPick: () => void; price?: number }) {
  return (
    <button
      onClick={onPick}
      aria-pressed={active}
      data-scene={id}
      className={cn(
        "scene-tile group relative isolate aspect-[16/10] overflow-hidden rounded-[18px] text-left transition-[transform,box-shadow] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] hover:-translate-y-0.5 active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2",
        active
          ? "ring-2 ring-accent ring-offset-2 ring-offset-background shadow-[0_8px_20px_-14px_rgba(15,23,42,0.5)]"
          : "shadow-[0_5px_16px_-12px_rgba(15,23,42,0.45)] hover:shadow-[0_12px_26px_-14px_rgba(15,23,42,0.5)]"
      )}
      style={id === "classic" ? { background: "linear-gradient(160deg, var(--background-elevated), var(--surface-2))" } : undefined}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {id !== "classic" && <img src={sceneImage(id, mode)} alt="" draggable={false} decoding="async" className="absolute inset-0 size-full object-cover" />}
      {id === "classic" && (
        <span aria-hidden className="absolute inset-3 flex flex-col gap-1.5 rounded-[10px] bg-surface/80 p-2 shadow-sm">
          <span className="h-1.5 w-10 rounded-full bg-foreground/50" />
          <span className="h-1 w-14 rounded-full bg-foreground/20" />
          <span className="mt-auto h-3 w-8 rounded-full bg-accent" />
        </span>
      )}
      <span aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/65 via-black/15 to-transparent" />
      <span className="absolute inset-x-2.5 bottom-2 flex items-center justify-between gap-2 text-left text-[13px] font-semibold tracking-[-0.01em] text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.6)]">
        <span className="truncate">{label}</span>
        {price !== undefined && (
          <span className="flex shrink-0 items-center gap-1 rounded-full bg-black/55 px-2 py-0.5 text-[11px] font-bold tabular-nums text-white">
            <Lock className="size-2.5" weight="bold" /> {price} XP
          </span>
        )}
        <span className={cn("flex size-[18px] shrink-0 items-center justify-center rounded-full border border-white/70 bg-white text-black shadow-sm transition-[opacity,transform] duration-300", active ? "scale-100 opacity-100" : "scale-50 opacity-0")}>
          <Check className="size-2.5" strokeWidth={3.5} />
        </span>
      </span>
    </button>
  );
}, (before, after) => before.id === after.id && before.label === after.label && before.active === after.active && before.mode === after.mode && before.price === after.price);

/** "Make your own": a photo (with softness and brightness), or one tap on
 * a colour blend. */
function CustomMaker() {
  const { scene, customTheme, setCustomTheme, setScene } = useTheme();
  const [analyzing, setAnalyzing] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const active = scene === "custom" && !!customTheme;
  const isPhoto = active && !customTheme?.css;

  async function handleFile(file: File | undefined) {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("That's not an image file");
      return;
    }
    setAnalyzing(true);
    try {
      const extracted = await extractThemeFromImage(file);
      setCustomTheme(extracted);
      toast.success("Your photo is now your background");
    } catch {
      toast.error("Couldn't read that image. Try a different one.");
    } finally {
      setAnalyzing(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-[1.3fr_2fr] gap-3">
        <button
          onClick={() => (customTheme && !customTheme.css && scene !== "custom" ? setScene("custom") : inputRef.current?.click())}
          className={cn(
            "group relative flex aspect-[16/11] flex-col items-center justify-center gap-1.5 overflow-hidden rounded-[16px] text-[12.5px] font-semibold transition-[transform,box-shadow] duration-300 hover:-translate-y-0.5 active:scale-[0.97]",
            isPhoto
              ? "text-white ring-2 ring-accent ring-offset-2 ring-offset-background"
              : "border-2 border-dashed border-border-strong bg-overlay-hover text-foreground-muted hover:border-accent hover:text-accent"
          )}
          style={customTheme && !customTheme.css ? { backgroundImage: `url(${customTheme.image})`, backgroundSize: "cover", backgroundPosition: "center" } : undefined}
        >
          <input ref={inputRef} type="file" accept="image/*" className="hidden" onChange={(e) => handleFile(e.target.files?.[0])} />
          {customTheme && !customTheme.css && <span aria-hidden className="absolute inset-0 bg-black/25" />}
          <span className="relative flex flex-col items-center gap-1.5">
            {analyzing ? <Loader2 className="size-6 animate-spin" /> : customTheme && !customTheme.css ? <RefreshCw className="size-5" /> : <ImagePlus className="size-6" weight="duotone" />}
            {analyzing ? "Reading colours…" : customTheme && !customTheme.css ? (scene === "custom" ? "Change photo" : "Use my photo") : "Upload a photo"}
          </span>
        </button>
        <div className="grid grid-cols-4 gap-2">
          {BLENDS.map((b) => {
            const on = active && customTheme?.css === b.css;
            return (
              <button
                key={b.name}
                title={b.name}
                aria-label={`${b.name} colour blend`}
                aria-pressed={on}
                onClick={() => setCustomTheme({ image: "", css: b.css, accent: b.accent, accentHover: b.accentHover, isDark: b.isDark })}
                className={cn(
                  "relative rounded-[12px] transition-[transform,box-shadow] duration-300 hover:-translate-y-0.5 hover:scale-[1.04] active:scale-95",
                  on ? "ring-2 ring-foreground ring-offset-2 ring-offset-background" : "shadow-[inset_0_0_0_1px_rgba(0,0,0,0.08)]"
                )}
                style={{ background: b.css }}
              >
                {on && <Check className="absolute inset-0 m-auto size-4 drop-shadow" style={{ color: b.isDark ? "#fff" : "#111" }} strokeWidth={3} />}
              </button>
            );
          })}
        </div>
      </div>
      <AnimatePresence initial={false}>
        {isPhoto && customTheme && (
          <motion.div
            key="sliders"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden"
          >
            <div className="glass-control grid gap-3 rounded-[16px] px-4 py-3.5">
              <Slider label="Softness" min={0} max={16} step={1} value={customTheme.blur ?? 3} onChange={(v) => setCustomTheme({ ...customTheme, blur: v })} format={(v) => (v === 0 ? "Sharp" : `${v}px`)} />
              <Slider label="Brightness" min={0.4} max={1.1} step={0.05} value={customTheme.dim ?? (customTheme.isDark ? 0.75 : 0.95)} onChange={(v) => setCustomTheme({ ...customTheme, dim: v })} format={(v) => `${Math.round(v * 100)}%`} />
              <div className="flex items-center justify-between">
                <span className="text-[12.5px] font-medium text-foreground-muted">Panels</span>
                <SlidingSegment
                  value={customTheme.isDark ? "dark" : "light"}
                  onChange={(v) => setCustomTheme({ ...customTheme, isDark: v === "dark" })}
                  options={[
                    { value: "light" as const, label: <span className="px-1 text-[12px]">Light</span> },
                    { value: "dark" as const, label: <span className="px-1 text-[12px]">Dark</span> },
                  ]}
                />
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Slider({ label, min, max, step, value, onChange, format }: { label: string; min: number; max: number; step: number; value: number; onChange: (v: number) => void; format: (v: number) => string }) {
  return (
    <label className="flex items-center gap-3">
      <span className="w-20 shrink-0 text-[12.5px] font-medium text-foreground-muted">{label}</span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="docket-range h-1.5 flex-1 cursor-pointer"
        style={{ ["--fill" as string]: `${((value - min) / (max - min)) * 100}%` }}
      />
      <span className="w-12 shrink-0 text-right text-[12px] tabular-nums text-foreground-subtle">{format(value)}</span>
    </label>
  );
}

type Section = "appearance" | "today";

const WIDGET_ICONS = { stats: BarChart3, missingAlerts: AlertTriangle, starred: Star, progress: Sparkles } as const;

/** The preview's picture: a new scene settles in over the old one (a soft
 * zoom and fade on the compositor), then the old one is dropped. */
function PreviewPictures({ src }: { src: string | null }) {
  const [shown, setShown] = useState<{ src: string | null; key: number }[]>(() => [{ src, key: 0 }]);
  const last = shown[shown.length - 1];
  if (last.src !== src) setShown(src && last.src ? [last, { src, key: last.key + 1 }] : [{ src, key: last.key + 1 }]);
  return (
    <>
      {shown.map((p, i) =>
        p.src ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={p.key}
            src={p.src}
            alt=""
            draggable={false}
            className={cn("absolute inset-0 size-full object-cover", i === shown.length - 1 && shown.length > 1 && "preview-settle")}
            onAnimationEnd={() => setShown((s) => s.slice(-1))}
          />
        ) : null
      )}
    </>
  );
}

/** A miniature Today page in the chosen scene — every change shows here first. */
function LivePreview() {
  const { scene, customTheme, theme } = useTheme();
  const [widgets] = useDashboardWidgets();
  const bg = scene === "custom" && customTheme ? customBackgroundStyle(customTheme) : scene === "classic" ? { background: "var(--background-elevated)" } : undefined;
  return (
    <div className="relative isolate flex min-h-0 flex-1 flex-col overflow-hidden rounded-[20px] shadow-[0_12px_32px_-14px_rgba(0,0,0,0.45)]">
      <span aria-hidden className="absolute inset-0 -z-10 overflow-hidden" style={bg}>
        <PreviewPictures src={scene !== "custom" && scene !== "classic" ? sceneImage(scene, theme, true) : null} />
      </span>
      <div className="relative flex flex-col gap-2 p-3">
        <div className="glass rounded-[12px] px-3 py-2.5">
          <span className="block h-1.5 w-12 rounded-full bg-foreground/20" />
          <span className="mt-1.5 block h-3 w-28 rounded-full bg-foreground/70" />
        </div>
        <AnimatePresence initial={false}>
          {widgets.stats && (
            <motion.div key="stats" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
              <div className="grid grid-cols-3 gap-1.5">
                {["var(--accent)", "var(--danger)", "var(--success)"].map((c, i) => (
                  <div key={i} className="glass flex flex-col items-center gap-1 rounded-[10px] py-2">
                    <span className="size-3 rounded-full" style={{ background: c, opacity: 0.85 }} />
                    <span className="h-1 w-6 rounded-full bg-foreground/25" />
                  </div>
                ))}
              </div>
            </motion.div>
          )}
          {widgets.missingAlerts && (
            <motion.div key="missing" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
              <div className="glass flex items-center gap-2 rounded-[10px] px-2.5 py-2" style={{ boxShadow: "inset 3px 0 0 var(--danger)" }}>
                <span className="h-1.5 w-20 rounded-full bg-danger/70" />
              </div>
            </motion.div>
          )}
          {widgets.starred && (
            <motion.div key="starred" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
              <div className="glass flex items-center gap-2 rounded-[10px] px-2.5 py-2" style={{ boxShadow: "inset 3px 0 0 var(--warning)" }}>
                <Star className="size-2.5 fill-warning text-warning" />
                <span className="h-1.5 w-16 rounded-full bg-foreground/30" />
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        <div className="glass flex flex-col gap-1.5 rounded-[12px] p-2">
          {[0.7, 0.55, 0.62].map((w, i) => (
            <div key={i} className="flex items-center gap-2">
              <span className="size-2.5 shrink-0 rounded-full border-[1.5px] border-foreground/30" />
              <span className="h-1.5 rounded-full bg-foreground/30" style={{ width: `${w * 100}%` }} />
            </div>
          ))}
          <span className="mt-0.5 h-5 w-16 self-end rounded-full bg-accent shadow-[0_4px_10px_-4px_var(--accent)]" />
        </div>
      </div>
      <span className="relative mt-auto m-3 self-start rounded-full border border-white/25 bg-black/25 px-3 py-1 text-[11.5px] font-semibold text-white backdrop-blur-md">
        {scene === "custom" ? "Your photo" : (SCENES.find((x) => x.id === scene)?.label ?? "Classic")} · {theme === "dark" ? "Dark" : "Light"}
      </span>
    </div>
  );
}

export function CustomizeDashboardDialog({
  open,
  onOpenChange,
  initialTab = "widgets",
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialTab?: "widgets" | "appearance";
}) {
  const { theme, setTheme, scene, setScene } = useTheme();
  // Cinematic scenes are bought with XP; one you already use is yours.
  const rewards = useRewards();
  const lockedPrice = (id: string) => {
    const price = SCENE_PRICES[id];
    if (price === undefined || !rewards.ready || rewards.shared || !rewards.enabled || scene === id || rewards.owns(`scene-${id}`)) return undefined;
    return price;
  };
  function pickScene(id: Exclude<Scene, "custom">, label: string) {
    const price = lockedPrice(id);
    if (price === undefined) return setScene(id);
    if (rewards.balance < price) return toast(`${label} costs ${price} XP`, { description: `You have ${rewards.balance}. Finish a few things to unlock it.` });
    toast(`Unlock ${label} for ${price} XP?`, {
      action: { label: "Unlock", onClick: () => void rewards.buy(`scene-${id}`, label).then((ok) => ok && setScene(id)) },
    });
  }
  // Warm the picture cache so switching scenes or light/dark never waits
  // on a download (about 600KB for every scene, both modes).
  useEffect(() => {
    if (!open) return;
    for (const { id } of SCENES) {
      if (id === "classic") continue;
      for (const m of ["light", "dark"] as const) {
        new Image().src = sceneImage(id, m);
        new Image().src = sceneImage(id, m, true);
      }
    }
  }, [open]);
  const [widgets, updateWidgets] = useDashboardWidgets();
  const [section, setSection] = useState<Section>(initialTab === "appearance" ? "appearance" : "today");
  const shownWidgets = WIDGET_ROWS.filter((r) => widgets[r.key]).length;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {/* A two-pane studio: a live preview on the left, the controls on the
          right. One fixed size, so switching sections never moves it. */}
      <DialogContent showClose={false} onOpenAutoFocus={(e) => e.preventDefault()} className="flex h-[min(680px,calc(100dvh-2rem))] max-w-4xl flex-col gap-0 overflow-hidden p-0 md:flex-row">
        <aside className="flex shrink-0 flex-col gap-4 border-b border-border bg-overlay-hover/40 p-4 md:w-[290px] md:border-b-0 md:border-r md:p-5">
          <div>
            <DialogTitle className="text-[20px] font-semibold tracking-tight">Theme studio</DialogTitle>
            <p className="mt-0.5 text-[12.5px] text-foreground-muted">Shape the backdrop and colour of your workspace.</p>
          </div>
          <SlidingSegment
            fill
            value={section}
            onChange={setSection}
            options={[
              { value: "appearance" as const, label: <span className="flex items-center gap-1.5 whitespace-nowrap"><Palette className="size-3.5" /> Appearance</span> },
              { value: "today" as const, label: <span className="flex items-center gap-1.5 whitespace-nowrap"><LayoutDashboard className="size-3.5" /> Widgets</span> },
            ]}
          />
          <div className="hidden min-h-0 flex-1 md:flex md:flex-col">
            <LivePreview />
          </div>
        </aside>

        <div className="relative flex min-h-0 flex-1 flex-col">
          {/* Inline position: the glass material's own rule would beat "absolute". */}
          <DialogClose style={{ position: "absolute" }} className="glass-control right-4 top-4 z-10 flex size-8 items-center justify-center rounded-full text-foreground-subtle transition-colors hover:text-foreground">
            <X className="size-3.5" />
          </DialogClose>
          <div key={section} className="cust-in min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-6 pt-5 md:px-7">
            {section === "appearance" ? (
              <div className="flex flex-col gap-7">
                <Group title="Mode">
                  <div className="grid grid-cols-2 gap-3">
                    {(["light", "dark"] as const).map((m) => (
                      <button
                        key={m}
                        onClick={() => setTheme(m)}
                        aria-pressed={theme === m}
                        className={cn(
                          "group flex flex-col gap-2 rounded-[18px] p-2 text-left transition-[box-shadow,transform] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] hover:-translate-y-0.5 active:scale-[0.97]",
                          theme === m ? "ring-2 ring-accent ring-offset-2 ring-offset-background shadow-md" : "glass-control"
                        )}
                      >
                        <span className={cn("flex h-20 flex-col gap-1.5 rounded-[12px] p-2.5", m === "light" ? "bg-[#f4f7fb]" : "bg-[#141821]")}>
                          <span className={cn("h-2 w-14 rounded-full", m === "light" ? "bg-[#1f2937]/70" : "bg-white/80")} />
                          <span className={cn("h-1.5 w-20 rounded-full", m === "light" ? "bg-[#1f2937]/25" : "bg-white/25")} />
                          <span className={cn("mt-auto h-5 rounded-[6px]", m === "light" ? "bg-white shadow-sm" : "bg-white/10")} />
                        </span>
                        <span className="flex items-center gap-1.5 px-1 pb-0.5 text-[13.5px] font-semibold text-foreground">
                          {m === "light" ? <Sun className="size-4" /> : <Moon className="size-4" />}
                          {m === "light" ? "Light" : "Dark"}
                          {theme === m && <Check className="ml-auto size-4 text-accent" strokeWidth={3} />}
                        </span>
                      </button>
                    ))}
                  </div>
                </Group>

                <Group title="Atmosphere" hint="Animated scenery behind your workspace.">
                  <div data-tour="scenes" className="flex flex-col gap-5">
                    {SCENE_GROUPS.map((g) => (
                      // Padding keeps the active ring inside the group's paint clip.
                      <div key={g.name} className="scene-group -m-2 p-2">
                        <div className="mb-2 flex items-baseline justify-between gap-2">
                          <p className="text-[11.5px] font-semibold uppercase tracking-[0.1em] text-foreground-subtle">{g.name}</p>
                          <p className="text-[11px] text-foreground-subtle">{g.note}</p>
                        </div>
                        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                          {g.scenes.map(({ id, label }) => (
                            <SceneTile key={id} id={id} label={label} active={scene === id} mode={theme} price={lockedPrice(id)} onPick={() => pickScene(id, label)} />
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </Group>

                <Group title="Make your own" hint="Your photo, or a colour blend.">
                  <CustomMaker />
                </Group>

                <AccentAndMotion />
              </div>
            ) : (
              <div className="flex flex-col gap-7">
                <Group title="On your Today page" hint={`${shownWidgets} of ${WIDGET_ROWS.length} showing`}>
                  <div className="flex flex-col gap-2.5">
                    {WIDGET_ROWS.map((row) => {
                      const Icon = WIDGET_ICONS[row.key];
                      const on = widgets[row.key];
                      return (
                        <label
                          key={row.key}
                          className={cn(
                            "flex cursor-pointer items-center gap-3.5 rounded-[18px] px-4 py-3.5 transition-[box-shadow,opacity] duration-300",
                            on ? "glass-control" : "glass-control opacity-70"
                          )}
                        >
                          <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-[12px] transition-colors duration-300", on ? "bg-accent-soft text-accent" : "bg-overlay-hover text-foreground-subtle")}>
                            <Icon className="size-[18px]" />
                          </span>
                          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                            <span className="text-[14px] font-semibold text-foreground">{row.label}</span>
                            <span className="text-[12.5px] text-foreground-muted">{row.description}</span>
                          </span>
                          <Switch checked={on} onCheckedChange={(checked) => updateWidgets({ [row.key]: checked })} />
                        </label>
                      );
                    })}
                  </div>
                </Group>
                <p className="text-[12.5px] text-foreground-subtle md:hidden">Your week list and the tabs always stay.</p>
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Group({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section>
      <div className="mb-3 flex items-baseline gap-2 pr-10">
        <h3 className="text-[15px] font-semibold tracking-tight text-foreground">{title}</h3>
        {hint && <span className="text-[12px] text-foreground-subtle">{hint}</span>}
      </div>
      {children}
    </section>
  );
}

/** Accent color (preset swatches + any custom color) and a pause switch
 * for the animated background. */
function AccentAndMotion() {
  const [accent, setAccentState] = useState<string | null>(() => (typeof window === "undefined" ? null : getAccent()));
  const [still, setStillState] = useState(() => (typeof window === "undefined" ? false : getStill()));
  const pick = (hex: string | null) => {
    setAccent(hex);
    setAccentState(hex);
  };
  return (
    <>
      <Group title="Accent color" hint="Buttons, highlights and the selection pill.">
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={() => pick(null)}
            className={cn(
              "flex h-9 items-center rounded-full px-3.5 text-[12.5px] font-semibold transition-[box-shadow] duration-200",
              accent === null ? "glass-tint text-accent-foreground" : "glass-control text-foreground-muted hover:text-foreground"
            )}
          >
            Theme default
          </button>
          {ACCENT_SWATCHES.map((hex) => (
            <button
              key={hex}
              onClick={() => pick(hex)}
              aria-label={`Accent ${hex}`}
              className="relative size-9 rounded-full transition-transform duration-200 hover:scale-110 active:scale-95"
              style={{
                background: `radial-gradient(circle at 30% 25%, color-mix(in srgb, ${hex} 55%, white), ${hex} 70%)`,
                boxShadow: accent?.toLowerCase() === hex ? "0 0 0 2px var(--background), 0 0 0 3px var(--foreground)" : "inset 0 1px 0 rgba(255,255,255,0.4)",
              }}
            >
              {accent?.toLowerCase() === hex && <Check className="absolute inset-0 m-auto size-4 text-white drop-shadow" strokeWidth={3} />}
            </button>
          ))}
          <label
            className="glass-control relative flex size-9 cursor-pointer items-center justify-center overflow-hidden rounded-full"
            title="Pick any color"
            style={accent && !ACCENT_SWATCHES.includes(accent.toLowerCase()) ? { boxShadow: "0 0 0 2px var(--background), 0 0 0 3px var(--foreground)" } : undefined}
          >
            <span className="size-5 rounded-full" style={{ background: "conic-gradient(red, orange, yellow, lime, cyan, blue, magenta, red)" }} />
            <input type="color" value={accent ?? "#2383e2"} onChange={(e) => pick(e.target.value)} className="absolute inset-0 cursor-pointer opacity-0" />
          </label>
        </div>
      </Group>

      <label className="glass-control flex cursor-pointer items-center justify-between gap-3 rounded-[18px] px-4 py-3.5">
        <span className="flex flex-col gap-0.5">
          <span className="text-[13.5px] font-semibold text-foreground">Pause background</span>
          <span className="text-[12px] text-foreground-subtle">Keep the scene, but freeze its motion so it&apos;s not distracting.</span>
        </span>
        <Switch
          checked={still}
          onCheckedChange={(v) => {
            setStill(v);
            setStillState(v);
          }}
        />
      </label>
    </>
  );
}
