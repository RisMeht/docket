"use client";

import { useLastDefined } from "@/lib/use-last-defined";
import useSWR from "swr";
import { Megaphone } from "@/components/icons";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { fetcher } from "@/lib/types";

interface Announcement {
  id: string;
  title: string;
  body: string;
}

export function AnnouncementPopup() {
  const { data, mutate } = useSWR<{ announcement: Announcement | null }>("/api/announcement", fetcher);
  const announcement = data?.announcement ?? null;
  const shown = useLastDefined(announcement);

  async function dismiss() {
    if (!announcement) return;
    await fetch("/api/announcement", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ announcementId: announcement.id }),
    });
    mutate({ announcement: null }, { revalidate: false });
  }

  return (
    <Dialog open={!!announcement} onOpenChange={(v) => !v && dismiss()}>
      <DialogContent className="max-w-md">
        {shown && (
          <>
            <DialogHeader>
              <div className="flex size-9 items-center justify-center rounded-full bg-accent-soft">
                <Megaphone className="size-4 text-accent" />
              </div>
              <DialogTitle className="pt-2">{shown.title}</DialogTitle>
            </DialogHeader>
            <p className="whitespace-pre-wrap break-words text-[14px] leading-relaxed text-foreground-muted">{shown.body}</p>
            <Button className="mt-5 w-full" onClick={dismiss}>
              Got it
            </Button>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
