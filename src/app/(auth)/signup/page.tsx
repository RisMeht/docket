"use client";

import { useEffect, useState } from "react";
import { track } from "@/lib/marketing-analytics";
import { useRouter } from "next/navigation";
import { Input, Label } from "@/components/ui/input";
import { DETECTED_TIMEZONE } from "@/lib/format";
import { GoogleButton } from "@/components/auth/google-button";
import { AuthBadge, AuthOr, UserPlusGlyph } from "@/components/auth/auth-chrome";
import { InviteBanner } from "@/components/auth/invite-banner";
import { savedInviteCode } from "@/lib/invite-code";
import { AgreeRow } from "@/components/legal/agree-row";
import { TERMS_VERSION } from "@/lib/legal";

export default function SignupPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [agreed, setAgreed] = useState(false);
  // Counts tries to continue without the box ticked, to nudge it each time.
  const [attention, setAttention] = useState(0);
  function needAgreement() {
    if (agreed) return true;
    setAttention((n) => n + 1);
    document.getElementById("signup-agree")?.scrollIntoView({ block: "center", behavior: "smooth" });
    return false;
  }
  // From the Docket Chrome extension (or a school link): ?school=<Canvas
  // address> picks the school, so onboarding skips straight to connecting.
  useEffect(() => { track("signup_started"); }, []);
  useEffect(() => {
    const school = new URLSearchParams(window.location.search).get("school")?.trim().toLowerCase() ?? "";
    if (/^[a-z0-9.-]+\.[a-z]{2,}$/.test(school) && school.length < 120) {
      try { localStorage.setItem("docket-school", school); } catch { /* fine */ }
    }
  }, []);
  const strength = password.length < 8 ? 0 : Math.min(3, 1 + Number(password.length >= 12) + Number(/[^A-Za-z]/.test(password) && /[A-Za-z]/.test(password)));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!needAgreement()) return;
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password, timezone: DETECTED_TIMEZONE, ref: savedInviteCode() ?? undefined, acceptTerms: true }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Couldn't create your account");
      track("signup_completed", { method: "email" });
      router.push("/onboarding");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-form">
      <InviteBanner />
      <AuthBadge><UserPlusGlyph /></AuthBadge>
      <h1 className="auth-title">Create your account</h1>
      <p className="auth-sub">Free for students. Your week, sorted in about a minute.</p>

      <div className="mt-7">
        <GoogleButton guard={needAgreement} terms={TERMS_VERSION} />
      </div>

      <AuthOr />

      <form onSubmit={submit} className="flex flex-col gap-3.5">
        <div>
          <Label htmlFor="account-name" className="auth-label">Name</Label>
          <Input id="account-name" name="name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} required />
        </div>
        <div>
          <Label htmlFor="account-email" className="auth-label">Email</Label>
          <Input id="account-email" name="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </div>
        <div>
          <Label htmlFor="account-password" className="auth-label">Password</Label>
          <div className="relative">
            <Input id="account-password" name="password" type={showPassword ? "text" : "password"} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} className="pr-16" />
            <button type="button" onClick={() => setShowPassword((v) => !v)} className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md px-2 py-1 text-[12px] font-semibold text-foreground-muted hover:text-foreground" aria-pressed={showPassword}>{showPassword ? "Hide" : "Show"}</button>
          </div>
          <div className="mt-2 flex items-center gap-2" aria-live="polite">
            <span className="flex flex-1 gap-1" aria-hidden>{[0, 1, 2].map((i) => <span key={i} className={`h-1 flex-1 rounded-full transition-colors duration-300 ${strength > i ? ["bg-danger", "bg-warning", "bg-success"][strength - 1] : "bg-overlay-hover-strong"}`} />)}</span>
            <span className="text-[12px] text-foreground-muted">{password ? ["Too short", "Okay", "Good", "Strong"][strength] : "At least 8 characters"}</span>
          </div>
        </div>
        <AgreeRow id="signup-agree" checked={agreed} onChange={(v) => { setAgreed(v); if (v) setAttention(0); }} attention={attention || undefined} />
        {error && <p role="alert" className="text-[13px] text-danger">{error}</p>}
        <button type="submit" disabled={loading} className="auth-primary">
          {loading ? "Creating account…" : "Sign up"}
        </button>
      </form>
    </div>
  );
}
