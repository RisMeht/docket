import Image from "next/image";
import { Check, Star } from "@/components/icons";

/**
 * The right half of sign-up and log-in: Docket itself, floating on a dark
 * field with a soft glow, and a few of the moments it's for. Pure CSS
 * motion, so it's there from first paint.
 */
export function AuthShowcase() {
  return (
    <aside className="auth-showcase" aria-hidden>
      <div className="auth-showcase-grid" />
      <div className="auth-showcase-glow" />
      <div className="auth-showcase-stage">
        <div className="auth-shot">
          <Image src="/landing/today-glass.jpg" alt="" width={1520} height={1330} priority sizes="40vw" />
        </div>
        <div className="auth-float auth-float-a"><span className="auth-dot bg-[#22a35a]"><Check className="size-3.5" weight="bold" /></span><span><b>Turned in on Canvas</b><small>Cell Respiration Lab · +20 XP</small></span></div>
        <div className="auth-float auth-float-b"><span className="auth-dot bg-[#f5a400]"><Star className="size-3.5" weight="bold" /></span><span><b>Starred</b><small>Reconstruction DBQ · Thursday</small></span></div>
        <div className="auth-float auth-float-c"><span className="auth-grade">94%</span><span><b>Grade posted</b><small>AP Biology · Lab 3</small></span></div>
      </div>
      <div className="auth-showcase-copy">
        <p className="auth-showcase-title">Your whole week, sorted.</p>
        <ul>
          <li><Check className="size-4" weight="bold" /> Every class from Canvas in one list</li>
          <li><Check className="size-4" weight="bold" /> Connects in three clicks</li>
          <li><Check className="size-4" weight="bold" /> Free, and made by a student</li>
        </ul>
      </div>
    </aside>
  );
}
