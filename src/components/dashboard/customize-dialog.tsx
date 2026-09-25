"use client";

import { Check, Sun, Moon, Waves, Trees, Palmtree, Sunset, Sparkle } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { useTheme, SCENES, type Scene } from "@/components/theme-provider";
import { useDashboardWidgets } from "@/lib/dashboard-widgets";
import { cn } from "@/lib/utils";

const SCENE_META: Record<Scene, { icon: typeof Waves; gradient: string }> = {
  classic: { icon: Sun, gradient: "linear-gradient(135deg, #2383e2, #0b6fcc)" },
  ocean: { icon: Waves, gradient: "linear-gradient(135deg, #0ea5b7, #2563eb, #22d3ee)" },
  forest: { icon: Trees, gradient: "linear-gradient(135deg, #166534, #65a30d, #ca8a04)" },
  beach: { icon: Palmtree, gradient: "linear-gradient(135deg, #f97316, #fbbf24, #06b6d4)" },
  sunset: { icon: Sunset, gradient: "linear-gradient(135deg, #7c5295, #db4a6b, #ffcf6b)" },
  aurora: { icon: Sparkle, gradient: "linear-gradient(135deg, #10b981, #06b6d4, #8b5cf6)" },
};

const WIDGET_ROWS: { key: "missingAlerts" | "starred" | "stats"; label: string; description: string }[] = [
  { key: "stats", label: "Quick stats", description: "Due today, missing, and completed-this-week counts" },
  { key: "missingAlerts", label: "Missing — needs attention", description: "Banner listing overdue submissions" },
  { key: "starred", label: "Starred", description: "Your starred assignments and tasks" },
];

export function CustomizeDashboardDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { theme, setTheme, scene, setScene } = useTheme();
  const [widgets, updateWidgets] = useDashboardWidgets();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Customize dashboard</DialogTitle>
          <DialogDescription>Pick what shows on Today and how Docket looks.</DialogDescription>
        </DialogHeader>

        <Tabs defaultValue="widgets">
          <TabsList className="w-full">
            <TabsTrigger value="widgets" className="flex-1">
              Widgets
            </TabsTrigger>
            <TabsTrigger value="appearance" className="flex-1">
              Appearance
            </TabsTrigger>
          </TabsList>

          <TabsContent value="widgets" className="mt-4 flex flex-col gap-1">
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

          <TabsContent value="appearance" className="mt-4 flex flex-col gap-5">
            <div>
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-foreground-subtle">Mode</p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => setTheme("light")}
                  className={cn(
                    "flex items-center justify-center gap-2 rounded-[var(--radius-md)] border py-2.5 text-[13px] font-medium transition-colors",
                    theme === "light" ? "border-accent bg-accent-soft text-accent" : "border-border-strong text-foreground-muted hover:bg-overlay-hover"
                  )}
                >
                  <Sun className="size-4" /> Light
                </button>
                <button
                  onClick={() => setTheme("dark")}
                  className={cn(
                    "flex items-center justify-center gap-2 rounded-[var(--radius-md)] border py-2.5 text-[13px] font-medium transition-colors",
                    theme === "dark" ? "border-accent bg-accent-soft text-accent" : "border-border-strong text-foreground-muted hover:bg-overlay-hover"
                  )}
                >
                  <Moon className="size-4" /> Dark
                </button>
              </div>
            </div>

            <div>
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-foreground-subtle">Scene</p>
              <div className="grid grid-cols-2 gap-2.5">
                {SCENES.map(({ id, label }) => {
                  const meta = SCENE_META[id];
                  const active = scene === id;
                  return (
                    <button
                      key={id}
                      onClick={() => setScene(id)}
                      className={cn(
                        "group relative flex flex-col items-start gap-2 overflow-hidden rounded-[var(--radius-lg)] border p-3 text-left transition-all",
                        active ? "border-accent shadow-[var(--shadow-glow)]" : "border-border-strong hover:border-border-strong"
                      )}
                    >
                      <div
                        className="flex h-12 w-full items-center justify-center rounded-[var(--radius-sm)]"
                        style={{ background: meta.gradient }}
                      >
                        <meta.icon className="size-5 text-white drop-shadow" />
                      </div>
                      <span className="text-[13px] font-medium text-foreground">{label}</span>
                      {active && (
                        <span className="absolute right-2 top-2 flex size-4 items-center justify-center rounded-full bg-accent text-white">
                          <Check className="size-2.5" strokeWidth={3} />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
