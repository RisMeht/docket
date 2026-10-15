"use client";

import { PageHeading } from "@/components/page-heading";
import { FileBrowser } from "@/components/files/file-browser";

export default function MyFilesPage() {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 pb-10 pt-6 md:px-8 md:pt-8">
      <PageHeading eyebrow="Canvas" title="My files" subtitle="Everything you've uploaded to Canvas. Add files here to attach them to messages." />
      <div className="mt-4">
        <FileBrowser scope={{ kind: "mine" }} color="var(--accent)" />
      </div>
    </div>
  );
}
