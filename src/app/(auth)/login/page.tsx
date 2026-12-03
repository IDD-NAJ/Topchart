"use client";
import { safeReturnPath } from "@/lib/return-path";

import { AuthShell } from "@/components/auth-shell"
import { GoogleAuthButton } from "@/components/google-auth-button"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useAuth } from "@/lib/auth-context"
import { isAdmin } from "@/lib/roles"
import {
  AlertCircle,
  Eye,
  EyeOff,
  Loader2,
} from "lucide-react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import React,{ Suspense,useState } from "react"

function LoginPageContent() {
  const { login }   = useAuth()
  const searchParams = useSearchParams()
  const [email, setEmail]           = useState("")
  const [password, setPassword]     = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError]           = useState("")
  const [isLoading, setIsLoading]   = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError("")
    setIsLoading(true)
    try {
      const result = await login(email, password)
      if (result.success) {
        const next = searchParams.get("next")
        const destination = result.mfaRequired ? "/dashboard/security?verify=1" : safeReturnPath(next, result.user && isAdmin(result.user.role) ? "/admin" : "/dashboard")
        window.dispatchEvent(new Event("auth:changed"))
        setTimeout(() => window.location.assign(destination), 300)
      } else {
        setError(result.error || "Invalid email or password")
        setIsLoading(false)
      }
    } catch {
      setError("Something went wrong. Please try again.")
      setIsLoading(false)
    }
  }

  return <AuthShell><div className="auth-heading"><p className="eyebrow">GOOD TO SEE YOU AGAIN</p><h1>Welcome back.</h1><p>Sign in to keep your day connected.</p></div><GoogleAuthButton /><div className="auth-divider"><span />or use your email<span /></div>{error && <div role="alert" className="auth-error"><AlertCircle size={18} />{error}</div>}<form onSubmit={handleSubmit} className="space-y-5"><div className="space-y-2"><Label htmlFor="email">Email address</Label><Input id="email" type="email" placeholder="you@example.com" value={email} onChange={event => setEmail(event.target.value)} required disabled={isLoading} autoComplete="email" /></div><div className="space-y-2"><div className="flex items-center justify-between gap-3"><Label htmlFor="password">Password</Label><Link href="/forgot-password" className="auth-text-link text-sm">Forgot password?</Link></div><div className="relative"><Input id="password" type={showPassword ? "text" : "password"} placeholder="Enter your password" value={password} onChange={event => setPassword(event.target.value)} required disabled={isLoading} autoComplete="current-password" className="pr-12" /><button type="button" onClick={() => setShowPassword(!showPassword)} className="password-toggle" aria-label={showPassword ? "Hide password" : "Show password"} aria-pressed={showPassword}>{showPassword ? <EyeOff size={18} /> : <Eye size={18} />}</button></div></div><Button type="submit" disabled={isLoading} className="auth-submit">{isLoading ? <><Loader2 className="animate-spin" />Signing in…</> : "Sign in"}</Button></form><p className="auth-switch">New to Topchart? <Link href="/register">Create an account</Link></p></AuthShell>;

}

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginPageContent />
    </Suspense>
  )
}
