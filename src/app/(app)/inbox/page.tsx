"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { InboxView } from "@/components/inbox/inbox-view";
import { Page } from "@/components/layout/page";
import { PageHeading } from "@/components/page-heading";
import { useInboxFeed } from "@/lib/inbox-feed";
import { CanvasChanges } from "@/components/inbox/canvas-changes";

function Inbox() {
  const item = useSearchParams().get("item");
  return <InboxView key={item ?? "all"} initialId={item} />;
}

export default function InboxPage() {
  const { unreadCount } = useInboxFeed();
  return (
    <Page width="full">
      <PageHeading title="Inbox" subtitle={unreadCount ? `${unreadCount} unread from your teachers` : "Announcements, messages and comments from your teachers"} />
      <div className="mt-4 empty:hidden">
        <CanvasChanges />
      </div>
      <Suspense>
        <Inbox />
      </Suspense>
    </Page>
  );
}
