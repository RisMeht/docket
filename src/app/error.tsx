"use client";

import { useEffect, useState } from "react";
import { StatusPage } from "@/components/status-page/status-page";

/** Any page that fails to load (e.g. the database is briefly unavailable).
 * Retries by itself every 20s, so it recovers without a manual reload. */
export default function Error({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  const [seconds, setSeconds] = useState(20);

  useEffect(() => {
    console.error(error);
  }, [error]);

  useEffect(() => {
    const id = setInterval(() => {
      setSeconds((s) => {
        if (s <= 1) {
          retry();
          return 20;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [retry]);

  return (
    <StatusPage
      code="Hmm."
      title="Docket can't reach its data right now"
      body={
        <>
          Your assignments are fine. This is a problem on Docket&apos;s end. Trying again automatically in{" "}
          <span className="font-semibold tabular-nums text-foreground">{seconds}s</span>.
        </>
      }
    >
      <button onClick={() => retry()} className="glass-tint rounded-[var(--radius-pill)] px-5 py-2.5 text-[14px] font-semibold text-accent-foreground">
        Try again now
      </button>
    </StatusPage>
  );
}
