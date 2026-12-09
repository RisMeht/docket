import { ArrowRight } from "@/components/icons";
import { GlassSections, PublicCta, PublicHero, PublicShell } from "@/components/public/public-page";
import { CHROME_EXTENSION_URL, pageMeta } from "@/lib/seo";

export const metadata = pageMeta({
  title: "Docket for Canvas: the Chrome extension",
  description: "Docket for Canvas connects your school's Canvas to Docket in one click, with your Canvas sign-in. No token to copy. Free on the Chrome Web Store.",
  path: "/chrome-extension",
});

export default function ChromeExtensionPage() {
  return (
    <PublicShell>
      <PublicHero eyebrow="Chrome extension" title="Connect Canvas in one click." accent="one click" intro="Docket for Canvas is a small Chrome extension that connects your school's Canvas to Docket with the Canvas sign-in you already have. No token to copy, nothing to paste." actions={false}>
        <div className="v2-actions v2-in" style={{ "--r": 3 } as React.CSSProperties}>
          <a href={CHROME_EXTENSION_URL} data-track="extension_install_clicked" data-track-placement="extension_page" className="glass-tint v2-btn">Add to Chrome, free <ArrowRight className="size-4" /></a>
        </div>
      </PublicHero>
      <GlassSections>
        <h2>What it does</h2>
        <ul>
          <li>When you choose Connect Canvas in Docket, it opens your Canvas and asks you once, on a small Docket card, whether to connect.</li>
          <li>On Allow, it makes a Canvas access key named &quot;Docket&quot; for your own account, the same key you could make by hand in Canvas settings, and hands it straight to Docket.</li>
          <li>Docket then brings in everything: assignments, what&apos;s missing, what&apos;s done and your grades.</li>
          <li>If your school doesn&apos;t let students make keys, it keeps Docket up to date from your Canvas sign-in instead.</li>
        </ul>
        <h2>How to set it up</h2>
        <ol>
          <li>Add Docket for Canvas from the Chrome Web Store.</li>
          <li>In Docket, choose Connect Canvas. Your Canvas opens in a new tab.</li>
          <li>Choose Allow on the Docket card. The tab closes and Docket carries on by itself.</li>
        </ol>
        <h2>Is it safe?</h2>
        <p>The extension only runs on your school&apos;s Canvas (instructure.com) and on docketplanner.me. It never sees your Canvas password. The key it makes is encrypted on Docket&apos;s server and never sent back to your browser, and you can delete it any time in Canvas under Account, Settings, or disconnect in Docket&apos;s Settings.</p>
        <h2>Not on Chrome?</h2>
        <p>On Safari, Firefox, a phone or a school-managed Chromebook that blocks extensions, Docket walks you through making the key by hand. It takes about a minute.</p>
      </GlassSections>
      <PublicCta placement="extension_close" />
    </PublicShell>
  );
}
