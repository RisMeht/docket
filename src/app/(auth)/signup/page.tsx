"use client";

import { useEffect, useState } from "react";
import { track } from "@/lib/marketing-analytics";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { DETECTED_TIMEZONE } from "@/lib/format";
import { GoogleButton } from "@/components/auth/google-button";
import { OrDivider } from "@/components/auth/or-divider";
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
    <div className="auth-card glass rounded-[28px] p-7">
      <InviteBanner />
      <h1 className="text-[34px] font-semibold leading-[1.05] tracking-[-0.035em] text-foreground">Make your planner</h1>
      <p className="mt-2.5 text-[16px] leading-relaxed text-foreground-muted">Free for students. You&apos;ll be looking at your week in about a minute.</p>

      <div className="mt-8 flex flex-col gap-2.5">
        <GoogleButton guard={needAgreement} terms={TERMS_VERSION} />
      </div>

      <div className="mt-5">
        <OrDivider />
      </div>

      <form onSubmit={submit} className="mt-1 flex flex-col gap-4">
        <div>
          <Label htmlFor="account-name" className="mb-1.5 block">Name</Label>
          <Input id="account-name" name="name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} required />
        </div>
        <div>
          <Label htmlFor="account-email" className="mb-1.5 block">Email</Label>
          <Input id="account-email" name="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </div>
        <div>
          <Label htmlFor="account-password" className="mb-1.5 block">Password</Label>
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
        {error && <p className="text-[13px] text-danger">{error}</p>}
        <Button type="submit" size="lg" disabled={loading} className="h-12 text-[15px]">
          {loading ? "Creating account…" : "Create account"}
        </Button>
      </form>

      <p className="mt-6 text-center text-[13px] text-foreground-subtle">
        Already have an account?{" "}
        <Link href="/login" className="text-accent hover:text-accent-hover">
          Log in
        </Link>
      </p>
    </div>
  );
}
