"use client";

import { useRef, useState } from "react";
import { Check, Sun, Moon, Waves, Trees, Palmtree, Sunset, Sparkle, ImagePlus, Loader2, RefreshCw, Flame, Flower2, Footprints, Orbit } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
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
        "group relative aspect-[4/3] overflow-hidden rounded-[var(--radius-lg)] text-left transition-[transform,box-shadow] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] hover:-translate-y-0.5",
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

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {/* One fixed height for both tabs: switching never resizes or
          re-centers the window — only the content inside cross-fades. */}
      <DialogContent className="flex h-[min(660px,calc(100dvh-2rem))] max-w-2xl flex-col overflow-hidden">
        <DialogHeader>
          <DialogTitle>Customize dashboard</DialogTitle>
          <DialogDescription>Pick what shows on Today and how Docket looks.</DialogDescription>
        </DialogHeader>

        <Tabs defaultValue={initialTab} className="flex min-h-0 flex-1 flex-col">
          <TabsList className="w-full shrink-0">
            <TabsTrigger value="widgets" className="flex-1">
              Widgets
            </TabsTrigger>
            <TabsTrigger value="appearance" className="flex-1">
              Appearance
            </TabsTrigger>
          </TabsList>

          <TabsContent value="widgets" className="-mx-2 mt-4 flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto overscroll-contain px-2 data-[state=inactive]:hidden">
            {WIDGET_ROWS.map((row) => (
              <label
                key={row.key}
                className="flex items-center justify-between gap-3 rounded-[var(--radius-md)] px-2.5 py-2.5 transition-colors hover:bg-overlay-hover"
              >
                <span className="flex flex-col gap-0.5">
                  <span className="text-[13px] font-medium text-foreground">{row.label}</span>
                  <span className="text-[12px] text-foreground-subtle">{row.description}</span>
                </span>
                <Switch
                  checked={widgets[row.key]}
                  onCheckedChange={(checked) => updateWidgets({ [row.key]: checked })}
                />
              </label>
            ))}
          </TabsContent>

          <TabsContent value="appearance" className="-mx-3 mt-3 flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto overscroll-contain px-3 pb-2 pt-1 data-[state=inactive]:hidden">
            <div>
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-foreground-subtle">Mode</p>
              <SlidingSegment
                fill
                value={theme}
                onChange={(m) => setTheme(m)}
                options={[
                  { value: "light" as const, label: <><Sun className="size-4" /> Light</> },
                  { value: "dark" as const, label: <><Moon className="size-4" /> Dark</> },
                ]}
              />
            </div>

            <AccentAndMotion />

            <div>
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-foreground-subtle">Scene</p>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {SCENES.map(({ id, label }) => {
                  const meta = SCENE_META[id];
                  const active = scene === id;
                  return (
                    <button
                      key={id}
                      onClick={() => setScene(id)}
                      aria-pressed={active}
                      className={cn(
                        "group relative aspect-[4/3] overflow-hidden rounded-[var(--radius-lg)] text-left transition-[transform,box-shadow] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] hover:-translate-y-0.5",
                        active
                          ? "shadow-[0_0_0_2px_var(--background),0_0_0_4px_var(--accent),0_10px_30px_-8px_var(--accent)]"
                          : "shadow-[0_1px_2px_rgba(0,0,0,0.12)] hover:shadow-[0_10px_24px_-10px_rgba(0,0,0,0.45)]"
                      )}
                      style={{ background: meta.gradient }}
                    >
                      {/* soft light from the top, like glass catching light */}
                      <span aria-hidden className="absolute inset-0 bg-[radial-gradient(120%_80%_at_20%_0%,rgba(255,255,255,0.35),transparent_55%)]" />
                      <meta.icon className="absolute left-1/2 top-[38%] size-7 -translate-x-1/2 -translate-y-1/2 text-white/95 drop-shadow-[0_2px_6px_rgba(0,0,0,0.35)] transition-transform duration-300 group-hover:scale-110" />
                      <span className="absolute inset-x-2 bottom-2 flex items-center justify-between rounded-full border border-white/25 bg-black/25 px-3 py-1.5 text-[12.5px] font-semibold text-white backdrop-blur-md">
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
              <p className="mt-2 text-[11px] text-foreground-subtle">
                Upload a photo and Docket pulls a matching accent color and light/dark mode straight from it.
              </p>
            </div>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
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
      <div>
        <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-foreground-subtle">Accent color</p>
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
      </div>

      <label className="flex items-center justify-between gap-3 rounded-[var(--radius-md)] px-1">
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
