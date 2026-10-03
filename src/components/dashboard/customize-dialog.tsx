"use client";

import { useRef, useState } from "react";
import { Check, X, Palette, LayoutDashboard, BarChart3, AlertTriangle, Star, Sun, Moon, Waves, Trees, Palmtree, Sunset, Sparkle, ImagePlus, Loader2, RefreshCw, Flame, Flower2, Footprints, Orbit } from "lucide-react";
import { toast } from "sonner";
import { DialogClose } from "@radix-ui/react-dialog";
import { AnimatePresence, motion } from "framer-motion";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { useTheme, SCENES, type Scene } from "@/components/theme-provider";
import { extractThemeFromImage } from "@/lib/image-theme";
import { useDashboardWidgets } from "@/lib/dashboard-widgets";
import { cn } from "@/lib/utils";
import { SlidingSegment } from "@/components/ui/sliding-segment";
import { ACCENT_SWATCHES, getAccent, getStill, setAccent, setStill } from "@/lib/appearance-prefs";

const SCENE_META: Record<Exclude<Scene, "custom">, { icon: typeof Waves; gradient: string }> = {
  classic: { icon: Sun, gradient: "linear-gradient(135deg, #2383e2, #0b6fcc)" },
  ocean: { icon: Waves, gradient: "linear-gradient(135deg, #0ea5b7, #2563eb, #22d3ee)" },
  forest: { icon: Trees, gradient: "linear-gradient(135deg, #166534, #65a30d, #ca8a04)" },
  beach: { icon: Palmtree, gradient: "linear-gradient(135deg, #f97316, #fbbf24, #06b6d4)" },
  sunset: { icon: Sunset, gradient: "linear-gradient(135deg, #7c5295, #db4a6b, #ffcf6b)" },
  aurora: { icon: Sparkle, gradient: "linear-gradient(135deg, #10b981, #06b6d4, #8b5cf6)" },
  dragon: { icon: Flame, gradient: "linear-gradient(135deg, #2a0a08, #b91c1c, #fb923c)" },
  sakura: { icon: Flower2, gradient: "linear-gradient(135deg, #f9a8d4, #f472b6, #fde2ec)" },
  dino: { icon: Footprints, gradient: "linear-gradient(135deg, #3f6212, #84cc16, #f59e0b)" },
  space: { icon: Orbit, gradient: "linear-gradient(135deg, #1e1b4b, #6d28d9, #db2777)" },
};

const WIDGET_ROWS: { key: "missingAlerts" | "starred" | "stats"; label: string; description: string }[] = [
  { key: "stats", label: "Quick stats", description: "Due today, missing, and completed-this-week counts" },
  { key: "missingAlerts", label: "Missing — needs attention", description: "Banner listing overdue submissions" },
  { key: "starred", label: "Starred", description: "Your starred assignments and tasks" },
];

function CustomSceneTile() {
  const { scene, customTheme, setCustomTheme, setScene } = useTheme();
  const [analyzing, setAnalyzing] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const active = scene === "custom";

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
      toast.success("Theme generated from your photo");
    } catch {
      toast.error("Couldn't read that image — try a different one");
    } finally {
      setAnalyzing(false);
    }
  }

  return (
    <button
      onClick={() => (customTheme ? setScene("custom") : inputRef.current?.click())}
      aria-pressed={active}
      className={cn(
        "group relative aspect-[16/11] overflow-hidden rounded-[16px] text-left transition-[transform,box-shadow] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] hover:-translate-y-0.5 active:scale-[0.97]",
        active
          ? "shadow-[0_0_0_2px_var(--background),0_0_0_4px_var(--accent),0_10px_30px_-8px_var(--accent)]"
          : customTheme
            ? "shadow-[0_1px_2px_rgba(0,0,0,0.12)]"
            : "border-2 border-dashed border-border-strong bg-overlay-hover hover:border-accent"
      )}
      style={customTheme ? { backgroundImage: `url(${customTheme.image})`, backgroundSize: "cover", backgroundPosition: "center" } : undefined}
    >
      <input ref={inputRef} type="file" accept="image/*" className="hidden" onChange={(e) => handleFile(e.target.files?.[0])} />
      <span className="absolute left-1/2 top-[38%] -translate-x-1/2 -translate-y-1/2">
        {analyzing ? (
          <Loader2 className="size-6 animate-spin text-foreground-muted" />
        ) : customTheme ? (
          <span
            role="button"
            aria-label="Replace photo"
            onClick={(e) => {
              e.stopPropagation();
              inputRef.current?.click();
            }}
            className="flex size-9 items-center justify-center rounded-full bg-black/0 text-transparent transition-colors group-hover:bg-black/40 group-hover:text-white"
          >
            <RefreshCw className="size-4" />
          </span>
        ) : (
          <ImagePlus className="size-7 text-foreground-subtle transition-colors group-hover:text-accent" />
        )}
      </span>
      <span
        className={cn(
          "absolute inset-x-2 bottom-2 flex items-center justify-between rounded-full px-3 py-1.5 text-[12.5px] font-semibold",
          customTheme ? "border border-white/25 bg-black/25 text-white backdrop-blur-md" : "text-foreground-muted"
        )}
      >
        {customTheme ? "Your photo" : "Upload a photo"}
        {active && (
          <span className="flex size-4 items-center justify-center rounded-full bg-white text-black">
            <Check className="size-2.5" strokeWidth={3.5} />
          </span>
        )}
      </span>
    </button>
  );
}

type Section = "appearance" | "today";

const WIDGET_ICONS = { stats: BarChart3, missingAlerts: AlertTriangle, starred: Star } as const;

/** A miniature Today page in the chosen scene — every change shows here first. */
function LivePreview() {
  const { scene, customTheme, theme } = useTheme();
  const [widgets] = useDashboardWidgets();
  const bg =
    scene === "custom" && customTheme
      ? { backgroundImage: `url(${customTheme.image})`, backgroundSize: "cover", backgroundPosition: "center" }
      : { background: SCENE_META[scene === "custom" ? "classic" : scene].gradient };
  return (
    <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden rounded-[20px] shadow-[0_12px_32px_-14px_rgba(0,0,0,0.45)]" style={{ ...bg, transition: "background 500ms ease" }}>
      <span aria-hidden className="absolute inset-0 bg-[radial-gradient(120%_80%_at_20%_0%,rgba(255,255,255,0.35),transparent_55%)]" />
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
            <DialogTitle className="text-[20px] font-semibold tracking-tight">Make it yours</DialogTitle>
            <p className="mt-0.5 text-[12.5px] text-foreground-muted">Changes apply instantly.</p>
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
                          theme === m ? "shadow-[0_0_0_2px_var(--accent),0_10px_28px_-12px_var(--accent)]" : "glass-control"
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

                <Group title="Scene" hint="The living background behind your glass.">
                  <div data-tour="scenes" className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {SCENES.map(({ id, label }) => {
                      const meta = SCENE_META[id];
                      const active = scene === id;
                      return (
                        <button
                          key={id}
                          onClick={() => setScene(id)}
                          aria-pressed={active}
                          className={cn(
                            "group relative aspect-[16/11] overflow-hidden rounded-[16px] text-left transition-[transform,box-shadow] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] hover:-translate-y-0.5 active:scale-[0.97]",
                            active
                              ? "shadow-[0_0_0_2px_var(--background),0_0_0_4px_var(--accent),0_10px_30px_-8px_var(--accent)]"
                              : "shadow-[0_1px_2px_rgba(0,0,0,0.12)] hover:shadow-[0_10px_24px_-10px_rgba(0,0,0,0.45)]"
                          )}
                          style={{ background: meta.gradient }}
                        >
                          <span aria-hidden className="absolute inset-0 bg-[radial-gradient(120%_80%_at_20%_0%,rgba(255,255,255,0.35),transparent_55%)]" />
                          <meta.icon className="absolute left-1/2 top-[40%] size-6 -translate-x-1/2 -translate-y-1/2 text-white/95 drop-shadow-[0_2px_6px_rgba(0,0,0,0.35)] transition-transform duration-300 group-hover:scale-110" />
                          <span className="absolute inset-x-1.5 bottom-1.5 flex items-center justify-between rounded-full border border-white/25 bg-black/25 px-2.5 py-1 text-[12px] font-semibold text-white backdrop-blur-md">
                            {label}
                            <span className={cn("flex size-4 items-center justify-center rounded-full bg-white text-black transition-[opacity,transform] duration-300", active ? "scale-100 opacity-100" : "scale-50 opacity-0")}>
                              <Check className="size-2.5" strokeWidth={3.5} />
                            </span>
                          </span>
                        </button>
                      );
                    })}
                    <CustomSceneTile />
                  </div>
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
                boxShadow: accent?.toLowerCase() === hex ? `0 0 0 2px var(--background), 0 0 0 4px ${hex}, 0 6px 16px -4px ${hex}` : "inset 0 1px 0 rgba(255,255,255,0.4)",
              }}
            >
              {accent?.toLowerCase() === hex && <Check className="absolute inset-0 m-auto size-4 text-white drop-shadow" strokeWidth={3} />}
            </button>
          ))}
          <label
            className="glass-control relative flex size-9 cursor-pointer items-center justify-center overflow-hidden rounded-full"
            title="Pick any color"
            style={accent && !ACCENT_SWATCHES.includes(accent.toLowerCase()) ? { boxShadow: `0 0 0 2px var(--background), 0 0 0 4px ${accent}` } : undefined}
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
