"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { Page } from "@/components/layout/page";
import { PageHeading } from "@/components/page-heading";
import { FlashcardsHome } from "@/components/flashcards/flashcards";

function Inner() {
  const note = useSearchParams().get("note");
  return <FlashcardsHome fromNote={note} />;
}

export default function FlashcardsPage() {
  return (
    <Page>
      <PageHeading title="Flashcards" subtitle="Make a deck from your notes and study a few minutes a day. Cards come back right before you'd forget them." />
      <Suspense>
        <Inner />
      </Suspense>
    </Page>
  );
}
