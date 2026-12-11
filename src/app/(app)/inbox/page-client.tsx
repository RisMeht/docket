"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { InboxView } from "@/components/inbox/inbox-view";
import { Page } from "@/components/layout/page";
import { PageHeading } from "@/components/page-heading";
import { useInboxFeed } from "@/lib/inbox-feed";

function Inbox() {
  const params = useSearchParams();
  const item = params.get("item");
  const view = params.get("view") === "updates" ? "updates" : undefined;
  return <InboxView key={`${item ?? "all"}:${view ?? ""}`} initialId={item} initialView={view} className="mt-4 fit:h-auto! fit:min-h-0 fit:flex-1" />;
}

export default function InboxPage() {
  const { unreadCount } = useInboxFeed();
  return (
    <Page width="full" fit>
      <PageHeading title="Inbox" subtitle={unreadCount ? `${unreadCount} unread from your teachers` : "Announcements, messages and comments from your teachers"} />
      <Suspense>
        <Inbox />
      </Suspense>
    </Page>
  );
}
