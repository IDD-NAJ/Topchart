"use client";
import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { LockKeyhole } from "lucide-react";
import { AuthShell } from "@/components/auth-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function PasswordRecovery({ reset = false }: { reset?: boolean }) {
  const params = useSearchParams();
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const submit = async (event: React.FormEvent) => {
    event.preventDefault(); setBusy(true); setError("");
    try {
      const response = await fetch("/api/auth/password-reset", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(reset ? { token: params.get("token"), password: value } : { email: value }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Please try again later.");
      setMessage(result.message);
    } catch (failure) { setError(failure instanceof Error ? failure.message : "Could not connect. Try again."); }
    finally { setBusy(false); }
  };
  return <AuthShell><section><div className="mb-5 inline-flex rounded-xl bg-blue-50 p-3 text-blue-800"><LockKeyhole /></div><div className="auth-heading"><p className="eyebrow">LET’S GET YOU BACK IN</p><h1>{reset ? "Choose a new password" : "Forgot your password?"}</h1><p className="mb-6 mt-3 text-sm leading-6 text-muted-foreground">{reset ? "Use at least 12 characters. Your existing sessions will be signed out." : "Enter the email address on your account and we’ll send you a secure reset link."}</p></div>{message ? <p role="status" className="rounded-xl bg-green-50 p-4 text-sm text-green-900">{message}</p> : <form onSubmit={submit} className="space-y-4"><div className="space-y-2"><Label htmlFor="recovery-value">{reset ? "New password" : "Email address"}</Label><Input id="recovery-value" autoComplete={reset ? "new-password" : "email"} type={reset ? "password" : "email"} required minLength={reset ? 12 : undefined} maxLength={reset ? 72 : 254} value={value} onChange={event => setValue(event.target.value)} /></div>{error && <p role="alert" className="text-sm text-destructive">{error}</p>}<Button className="auth-submit" disabled={busy || (reset && !params.get("token"))}>{busy ? "Please wait…" : reset ? "Update password" : "Send reset link"}</Button></form>}<Link href="/login" className="mt-6 block text-center text-sm font-medium text-blue-800 underline">Back to sign in</Link></section></AuthShell>;
}
