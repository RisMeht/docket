import { pwaIconMark } from "@/lib/pwa-icon";

/* Hands the launch over from iOS to the page. The installed app's launch
 * screen is /splash/<size> (see lib/splash.ts); this paints the same picture
 * with the first bytes of HTML (THEME_INIT_SCRIPT sets data-launching once
 * per launch, home-screen app only), then cross-fades into the page once it
 * has loaded. A fixed layer, so it never moves the page (CLS stays 0). */
const FADE_SCRIPT = `(function(){var r=document.documentElement;if(!r.hasAttribute('data-launching'))return;var t0=performance.now(),done=false;function go(){if(done)return;done=true;setTimeout(function(){requestAnimationFrame(function(){r.setAttribute('data-launched','');setTimeout(function(){r.removeAttribute('data-launching');r.removeAttribute('data-launched')},460)})},Math.max(0,300-(performance.now()-t0)))}if(document.readyState==='complete')go();else addEventListener('load',go);setTimeout(go,1800)})();`;

export function LaunchSplash() {
  return (
    <>
      <div id="launch-splash" aria-hidden="true">
        <div className="ls-icon">{pwaIconMark()}</div>
        <div className="ls-name">Docket</div>
      </div>
      <script dangerouslySetInnerHTML={{ __html: FADE_SCRIPT }} />
    </>
  );
}
