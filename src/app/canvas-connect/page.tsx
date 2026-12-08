import { PublicHero, PublicShell } from "@/components/public/public-page";
import { CanvasHandoff } from "./handoff";

/** Where "Connect Docket" lands when no Docket tab opened Canvas. */
export default function CanvasConnectPage() {
  return (
    <PublicShell analytics={false}>
      <PublicHero compact actions={false} title="Connect Canvas" accent="Canvas">
        <div className="mt-10 pb-10"><CanvasHandoff /></div>
      </PublicHero>
    </PublicShell>
  );
}
