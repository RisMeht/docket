"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Input, Label } from "@/components/ui/input";
import { GoogleButton } from "@/components/auth/google-button";
import { CanvasButton } from "@/components/auth/canvas-button";
import { AuthBadge, AuthOr, UserGlyph } from "@/components/auth/auth-chrome";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(() => searchParams.get("error") ?? (searchParams.get("deactivated") ? "This account has been deactivated. Contact your administrator." : null));
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Couldn't log in");
      router.push(searchParams.get("next") ?? "/today");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-form">
      <AuthBadge><UserGlyph /></AuthBadge>
      <h1 className="auth-title">Welcome back!</h1>
      <p className="auth-sub">Log in to see what&apos;s due.</p>

      <div className="mt-7">
        <GoogleButton />
      </div>
      <p className="auth-canvas">
        Made your account with Canvas? <CanvasButton link />
      </p>

      <AuthOr />

      <form onSubmit={submit} className="flex flex-col gap-3.5">
        <div>
          <Label htmlFor="account-email" className="auth-label">Email</Label>
          <Input id="account-email" name="email" type="email" autoComplete="email" placeholder="you@school.edu" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </div>
        <div>
          <div className="flex items-baseline justify-between">
            <Label htmlFor="account-password" className="auth-label">Password</Label>
            <Link href="/forgot-password" className="auth-link-quiet">
              Forgot password?
            </Link>
          </div>
          <Input id="account-password" name="password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </div>
        {error && <p role="alert" className="text-[13px] text-danger">{error}</p>}
        <button type="submit" disabled={loading} className="auth-primary mt-1">
          {loading ? "Logging in…" : "Log in"}
        </button>
      </form>

      <p className="auth-legal">
        By continuing, you agree to Docket&apos;s <Link href="/terms">Terms</Link> and <Link href="/privacy">Privacy Policy</Link>.
      </p>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
