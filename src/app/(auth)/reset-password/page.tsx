"use client";

import { enterApp } from "@/lib/enter-app";
import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";

function ResetForm() {
  const router = useRouter();
  const token = useSearchParams().get("token") ?? "";
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (password !== confirm) return setError("Those passwords don't match.");
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/reset-password", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token, password }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Something went wrong");
      enterApp(router, "/today");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
      setLoading(false);
    }
  }

  if (!token)
    return (
      <div className="rounded-[var(--radius-xl)] border border-border bg-surface p-7 text-center shadow-[var(--shadow-lg)]">
        <h1 className="text-[20px] font-semibold tracking-tight">This link isn&apos;t complete</h1>
        <p className="mt-2 text-[14px] text-foreground-muted">Open the link from your email again, or ask for a new one.</p>
        <Link href="/forgot-password" className="mt-5 inline-block text-[14px] font-medium text-accent">
          Get a new link
        </Link>
      </div>
    );

  return (
    <div className="rounded-[var(--radius-xl)] border border-border bg-surface p-7 shadow-[var(--shadow-lg)]">
      <h1 className="text-[20px] font-semibold tracking-tight">Choose a new password</h1>
      <p className="mt-1 text-sm text-foreground-subtle">At least 8 characters.</p>
      <form onSubmit={submit} className="mt-6 flex flex-col gap-4">
        <div>
          <Label className="mb-1.5 block">New password</Label>
          <Input type="password" autoComplete="new-password" minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} required />
        </div>
        <div>
          <Label className="mb-1.5 block">Type it again</Label>
          <Input type="password" autoComplete="new-password" minLength={8} value={confirm} onChange={(e) => setConfirm(e.target.value)} required />
        </div>
        {error && (
          <p className="text-[13px] text-danger">
            {error}{" "}
            {error.includes("expired") && (
              <Link href="/forgot-password" className="font-medium underline">
                Get a new link
              </Link>
            )}
          </p>
        )}
        <Button type="submit" size="lg" disabled={loading}>
          {loading ? "Saving…" : "Save and log in"}
        </Button>
      </form>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense>
      <ResetForm />
    </Suspense>
  );
}
