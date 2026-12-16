"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Input, Label } from "@/components/ui/input";
import { GoogleButton } from "@/components/auth/google-button";
import { CanvasButton } from "@/components/auth/canvas-button";
import { AuthLegal, AuthOr } from "@/components/auth/auth-chrome";
import { TERMS_VERSION } from "@/lib/legal";
import { enterApp } from "@/lib/enter-app";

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
      enterApp(router, searchParams.get("next") ?? "/today");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-form">
      <h1 className="auth-title">Welcome back</h1>

      {/* A Google sign-in here can still make a new account, so it carries
          the Terms version the line below agrees to. */}
      <div className="auth-google">
        <GoogleButton terms={TERMS_VERSION} />
      </div>
      <p className="auth-canvas">
        Made your account with Canvas? <CanvasButton link />
      </p>

      <AuthOr />

      <form onSubmit={submit} className="auth-fields">
        <div>
          <Label htmlFor="account-email" className="auth-label">Email</Label>
          <Input id="account-email" name="email" type="email" autoComplete="email" placeholder="you@school.edu" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </div>
        <div>
          <div className="auth-label-row">
            <Label htmlFor="account-password" className="auth-label">Password</Label>
            <Link href="/forgot-password" className="auth-link-quiet">
              Forgot password?
            </Link>
          </div>
          <Input id="account-password" name="password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </div>
        {error && <p role="alert" className="auth-error">{error}</p>}
        <button type="submit" disabled={loading} className="auth-primary">
          {loading ? "Logging in…" : "Log in"}
        </button>
      </form>

      <AuthLegal />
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
