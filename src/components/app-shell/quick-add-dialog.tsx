"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Sparkles, Loader2 } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useTasks } from "@/lib/hooks";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function isoToLocalInput(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function QuickAddDialog({ open, onOpenChange }: Props) {
  const { mutate } = useTasks();
  const [title, setTitle] = useState("");
  const [dueAt, setDueAt] = useState("");
  const [priority, setPriority] = useState<string>("none");
  const [submitting, setSubmitting] = useState(false);
  const [parsing, setParsing] = useState(false);

  async function parseWithAi() {
    if (!title.trim() || parsing) return;
    setParsing(true);
    try {
      const res = await fetch("/api/ai/parse-task", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: title }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Couldn't parse that");
      setTitle(data.title);
      if (data.dueAt) setDueAt(isoToLocalInput(data.dueAt));
      if (data.priority) setPriority(data.priority);
      toast.success("Filled in the details — review and add");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't parse that");
    } finally {
      setParsing(false);
    }
  }

  async function submit() {
    if (!title.trim()) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          dueAt: dueAt ? new Date(dueAt).toISOString() : null,
          priority: priority === "none" ? null : priority,
        }),
      });
      if (!res.ok) throw new Error();
      await mutate();
      toast.success("Task added");
      setTitle("");
      setDueAt("");
      setPriority("none");
      onOpenChange(false);
    } catch {
      toast.error("Couldn't add task");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Quick add</DialogTitle>
        </DialogHeader>
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <div>
            <Label className="mb-1.5 block">What do you need to do?</Label>
            <div className="relative">
              <Input
                autoFocus
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Try: essay due friday at 5pm, high priority"
                className="pr-10"
              />
              <button
                type="button"
                onClick={parseWithAi}
                disabled={!title.trim() || parsing}
                title="Fill in date & priority with AI"
                className="absolute right-2 top-1/2 flex size-6 -translate-y-1/2 items-center justify-center rounded-md text-accent transition-colors hover:bg-accent-soft disabled:pointer-events-none disabled:opacity-30"
              >
                {parsing ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
              </button>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="mb-1.5 block">Due</Label>
              <Input type="datetime-local" value={dueAt} onChange={(e) => setDueAt(e.target.value)} />
            </div>
            <div>
              <Label className="mb-1.5 block">Priority</Label>
              <Select value={priority} onValueChange={setPriority}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">None</SelectItem>
                  <SelectItem value="low">Low</SelectItem>
                  <SelectItem value="medium">Medium</SelectItem>
                  <SelectItem value="high">High</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <Button type="submit" disabled={!title.trim() || submitting} className="mt-1">
            {submitting ? "Adding…" : "Add task"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
