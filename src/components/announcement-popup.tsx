"use client";

import { usePromptTurn } from "@/lib/prompt-queue";
import { useLastDefined } from "@/lib/use-last-defined";
import useSWR from "swr";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { PopupCard } from "@/components/broadcasts";
import { fetcher } from "@/lib/types";

interface Announcement {
  id: string;
  title: string;
  body: string;
}

/** The site announcement (Admin > Site), in the same window as pop-ups. */
export function AnnouncementPopup() {
  const { data, mutate } = useSWR<{ announcement: Announcement | null }>("/api/announcement", fetcher);
  const announcement = data?.announcement ?? null;
  const shown = useLastDefined(announcement);
  const turn = usePromptTurn("announcement", !!announcement, "urgent");

  async function dismiss() {
    if (!announcement) return;
    mutate({ announcement: null }, { revalidate: false });
    await fetch("/api/announcement", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ announcementId: announcement.id }),
    }).catch(() => {});
  }

  return (
    <Dialog open={turn} onOpenChange={(v) => !v && void dismiss()}>
      <DialogContent className="max-w-[400px] p-4 sm:p-5">
        {shown && <PopupCard b={{ id: `ann-${shown.id}`, kind: "popup", title: shown.title, body: shown.body, ctaLabel: null, ctaUrl: null, dismissible: true }} onClose={() => void dismiss()} Title={DialogTitle} />}
      </DialogContent>
    </Dialog>
  );
}
