"use client";

import { useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/forgot-password", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Something went wrong");
      setSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="rounded-[var(--radius-xl)] border border-border bg-surface p-7 shadow-[var(--shadow-lg)]">
      <h1 className="text-[20px] font-semibold tracking-tight">Reset your password</h1>
      {sent ? (
        <>
          <p className="mt-2 text-[14px] leading-relaxed text-foreground-muted">
            If there&apos;s a Docket account for <span className="font-medium text-foreground">{email}</span>, a link to choose a new password is on its way. It expires in an hour.
          </p>
          <Link href="/login" className="mt-6 block text-center text-[14px] font-medium text-accent hover:text-accent-hover">
            Back to log in
          </Link>
        </>
      ) : (
        <>
          <p className="mt-1 text-sm text-foreground-subtle">We&apos;ll email you a link to choose a new one.</p>
          <form onSubmit={submit} className="mt-6 flex flex-col gap-4">
            <div>
              <Label className="mb-1.5 block">Email</Label>
              <Input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </div>
            {error && <p className="text-[13px] text-danger">{error}</p>}
            <Button type="submit" size="lg" disabled={loading}>
              {loading ? "Sending…" : "Send reset link"}
            </Button>
          </form>
          <p className="mt-6 text-center text-[13px] text-foreground-subtle">
            Remembered it?{" "}
            <Link href="/login" className="text-accent hover:text-accent-hover">
              Log in
            </Link>
          </p>
        </>
      )}
    </div>
  );
}
