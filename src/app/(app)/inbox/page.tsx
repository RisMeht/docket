"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { InboxView } from "@/components/inbox/inbox-view";

function Inbox() {
  const item = useSearchParams().get("item");
  return <InboxView key={item ?? "all"} initialId={item} />;
}

export default function InboxPage() {
  return (
    <div className="p-4 md:p-6">
      <Suspense>
        <Inbox />
      </Suspense>
    </div>
  );
}
