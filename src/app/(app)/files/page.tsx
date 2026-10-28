"use client";

import { PageHeading } from "@/components/page-heading";
import { FileBrowser } from "@/components/files/file-browser";

export default function MyFilesPage() {
  return (
    <div className="mx-auto w-full max-w-[1080px] px-4 pb-16 pt-5 md:px-8 md:pt-7">
      <PageHeading title="My files" subtitle="What you've uploaded to Canvas. Add files here to attach them to messages." />
      <div className="mt-4">
        <FileBrowser scope={{ kind: "mine" }} color="var(--accent)" />
      </div>
    </div>
  );
}
