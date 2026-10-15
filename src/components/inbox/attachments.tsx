"use client";

import { useRef, useState } from "react";
import { toast } from "sonner";
import { Loader2, Paperclip, X } from "@/components/icons";
import { uploadUserFile } from "@/lib/upload-user-file";

export type Attached = { id: string; name: string };

/** Files for a message: uploaded to Canvas as you pick them, then sent by
 * id. Max 5 per message. */
export function useAttachments() {
  const [items, setItems] = useState<Attached[]>([]);
  const [busy, setBusy] = useState(0);

  async function add(files: FileList | File[] | null) {
    const list = Array.from(files ?? []);
    if (!list.length) return;
    if (items.length + list.length > 5) {
      toast.error("You can attach up to 5 files.");
      return;
    }
    setBusy((n) => n + list.length);
    for (const f of list) {
      try {
        const id = await uploadUserFile(f, { folderPath: "conversation attachments" });
        setItems((cur) => [...cur, { id: String(id), name: f.name }]);
      } catch (err) {
        toast.error(err instanceof Error ? err.message : `Couldn't attach ${f.name}`);
      } finally {
        setBusy((n) => n - 1);
      }
    }
  }
  return { items, busy: busy > 0, add, remove: (id: string) => setItems((c) => c.filter((x) => x.id !== id)), clear: () => setItems([]), ids: items.map((i) => i.id) };
}

export function AttachBar({ att, className }: { att: ReturnType<typeof useAttachments>; className?: string }) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <div className={className}>
      <div className="flex flex-wrap items-center gap-1.5">
        <button type="button" onClick={() => input.current?.click()} disabled={att.busy} className="flex h-8 items-center gap-1.5 rounded-full px-3 text-[12.5px] font-semibold text-foreground-muted transition-colors hover:bg-overlay-hover hover:text-foreground">
          {att.busy ? <Loader2 className="size-3.5 animate-spin" /> : <Paperclip className="size-3.5" />} Attach
        </button>
        {att.items.map((a) => (
          <span key={a.id} className="flex max-w-[220px] items-center gap-1 rounded-full bg-accent-soft py-0.5 pl-2.5 pr-1 text-[12.5px] font-semibold text-accent">
            <span className="truncate">{a.name}</span>
            <button type="button" onClick={() => att.remove(a.id)} aria-label={`Remove ${a.name}`} className="flex size-5 shrink-0 items-center justify-center rounded-full hover:bg-accent/15">
              <X className="size-3" />
            </button>
          </span>
        ))}
      </div>
      <input
        ref={input}
        type="file"
        multiple
        hidden
        onChange={(e) => {
          void att.add(e.target.files);
          e.target.value = "";
        }}
      />
    </div>
  );
}
