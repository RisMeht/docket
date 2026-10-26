"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { DETECTED_TIMEZONE } from "@/lib/format";
import { GoogleButton } from "@/components/auth/google-button";
import { CanvasButton } from "@/components/auth/canvas-button";
import { OrDivider } from "@/components/auth/or-divider";
import { InviteBanner } from "@/components/auth/invite-banner";

export default function SignupPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password, timezone: DETECTED_TIMEZONE }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Couldn't create your account");
      router.push("/onboarding");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="glass rounded-[28px] p-7">
      <InviteBanner />
      <h1 className="text-[20px] font-semibold tracking-tight">Create your account</h1>
      <p className="mt-1 text-sm text-foreground-subtle">Free for students. Takes about a minute.</p>

      <div className="mt-6 flex flex-col gap-2.5">
        <GoogleButton />
        <CanvasButton />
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
          <Input id="account-password" name="password" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} />
          <p className="mt-1 text-[11px] text-foreground-subtle">At least 8 characters.</p>
        </div>
        {error && <p className="text-[13px] text-danger">{error}</p>}
        <Button type="submit" size="lg" disabled={loading} className="mt-1">
          {loading ? "Creating account…" : "Create account"}
        </Button>
      </form>

      <p className="mt-6 text-center text-[13px] text-foreground-subtle">
        Already have an account?{" "}
        <Link href="/login" className="text-accent hover:text-accent-hover">
          Log in
        </Link>
      </p>
      <p className="mt-3 text-center text-[12px] text-foreground-subtle">
        By signing up you confirm you&apos;re 13 or older and agree to the{" "}
        <Link href="/terms" className="underline hover:text-foreground">Terms</Link> and{" "}
        <Link href="/privacy" className="underline hover:text-foreground">Privacy policy</Link>.
      </p>
    </div>
  );
}
