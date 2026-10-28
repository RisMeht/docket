"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { GoogleButton } from "@/components/auth/google-button";
import { CanvasButton } from "@/components/auth/canvas-button";
import { OrDivider } from "@/components/auth/or-divider";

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
    <div className="auth-card glass rounded-[28px] p-7">
      <h1 className="text-[20px] font-semibold tracking-tight">Welcome back</h1>
      <p className="mt-1 text-sm text-foreground-subtle">Log in to see what&apos;s due.</p>

      <div className="mt-6 flex flex-col gap-2.5">
        <GoogleButton />
        <CanvasButton />
      </div>

      <div className="mt-5">
        <OrDivider />
      </div>

      <form onSubmit={submit} className="mt-1 flex flex-col gap-4">
        <div>
          <Label htmlFor="account-email" className="mb-1.5 block">Email</Label>
          <Input id="account-email" name="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </div>
        <div>
          <div className="mb-1.5 flex items-baseline justify-between">
            <Label htmlFor="account-password">Password</Label>
            <Link href="/forgot-password" className="text-[13px] text-foreground-subtle transition-colors hover:text-accent">
              Forgot password?
            </Link>
          </div>
          <Input id="account-password" name="password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </div>
        {error && <p className="text-[13px] text-danger">{error}</p>}
        <Button type="submit" size="lg" disabled={loading} className="mt-1">
          {loading ? "Logging in…" : "Log in"}
        </Button>
      </form>

      <p className="mt-6 text-center text-[13px] text-foreground-subtle">
        New to Docket?{" "}
        <Link href="/signup" className="text-accent hover:text-accent-hover">
          Create an account
        </Link>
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
