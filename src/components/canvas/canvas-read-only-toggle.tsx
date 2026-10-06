"use client";

import useSWR from "swr";
import { toast } from "sonner";
import { Switch } from "@/components/ui/switch";

const fetcher = (url: string) => fetch(url).then((r) => r.json());

/** For an alt or test account signed in to someone's real Canvas: Docket
 * keeps syncing but never changes anything on Canvas. */
export function CanvasReadOnlyToggle() {
  const { data, mutate } = useSWR<{ readOnly: boolean }>("/api/canvas/read-only", fetcher);
  const on = !!data?.readOnly;

  async function set(v: boolean) {
    mutate({ readOnly: v }, { revalidate: false });
    const res = await fetch("/api/canvas/read-only", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ readOnly: v }) });
    if (!res.ok) {
      mutate();
      toast.error("Couldn't save that");
      return;
    }
    toast.success(v ? "Docket won't change anything on Canvas" : "Docket can update Canvas again");
  }

  return (
    <div className="flex items-start gap-3 rounded-[14px] border border-border/60 bg-surface/40 p-3.5">
      <div className="min-w-0 flex-1">
        <p className="text-[13.5px] font-semibold text-foreground">Don&apos;t change anything on Canvas</p>
        <p className="mt-0.5 text-[12px] leading-relaxed text-foreground-muted">
          For a second or test account using the same Canvas. Docket still syncs everything, but checking things off, reading messages and the rest stay in Docket only. Turning in work and replying are switched off.
        </p>
      </div>
      <Switch checked={on} onCheckedChange={set} aria-label="Don't change anything on Canvas" disabled={!data} />
    </div>
  );
}
