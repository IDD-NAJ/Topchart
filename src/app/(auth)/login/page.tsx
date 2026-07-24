"use client"

import React, { useState } from "react"
import { useSearchParams } from "next/navigation"
import { Suspense } from "react"
import Link from "next/link"
import { useAuth } from "@/lib/auth-context"
import { GoogleAuthButton } from "@/components/google-auth-button"
import { isAdmin } from "@/lib/roles"
import { Header } from "@/components/header"
import { Footer } from "@/components/footer"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  AlertCircle,
  Eye,
  EyeOff,
  Loader2,
  ShieldCheck,
  Lock,
  ArrowRight,
  ShoppingBag,
} from "lucide-react"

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
        const destination =
          next && next.startsWith("/") && !next.startsWith("//")
            ? next
            : result.user && isAdmin(result.user.role)
            ? "/admin"
            : "/dashboard"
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

  return (
    <div className="flex min-h-screen flex-col bg-background pt-[70px]">
      <Header />

      <main className="flex flex-1 items-center justify-center px-4 py-10 sm:px-6">
        <div className="w-full max-w-md space-y-6">

          {/* Buy as guest — always at top of the form */}
          <Link
            href="/checkout"
            className="flex items-center justify-between gap-3 rounded-xl border px-4 py-3 transition-opacity hover:opacity-90"
            style={{ borderColor: "rgba(243,143,32,0.35)", backgroundColor: "rgba(243,143,32,0.08)" }}
          >
            <span className="flex items-center gap-2.5">
              <span
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
                style={{ backgroundColor: "rgba(243,143,32,0.18)" }}
              >
                <ShoppingBag className="h-4 w-4" style={{ color: "#F38F20" }} />
              </span>
              <span className="text-sm font-semibold text-foreground">
                No account needed — <span style={{ color: "#F38F20" }}>Buy as guest</span>
              </span>
            </span>
            <ArrowRight className="h-4 w-4 shrink-0" style={{ color: "#F38F20" }} />
          </Link>

          {/* Form card */}
          <div className="rounded-2xl border border-border bg-card p-6 sm:p-8 space-y-6">
            {/* Heading */}
            <div className="text-center">
              <h1 className="text-2xl font-black tracking-tight text-foreground text-balance">Welcome back</h1>
              <p className="mt-1 text-sm text-muted-foreground">Sign in to your Topchart account</p>
            </div>

            {/* Google */}
            <GoogleAuthButton text="Continue with Google" />

            {/* Divider */}
            <div className="flex items-center gap-3">
              <span className="flex-1 border-t border-border" />
              <span className="text-xs font-medium uppercase tracking-widest text-muted-foreground">or</span>
              <span className="flex-1 border-t border-border" />
            </div>

            {/* Error */}
            {error && (
              <div className="flex items-center gap-2 rounded-xl border border-destructive/20 bg-destructive/5 p-3 text-sm text-destructive">
                <AlertCircle className="h-4 w-4 shrink-0" />
                {error}
              </div>
            )}

            {/* Form */}
            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="space-y-1.5">
                <Label htmlFor="email" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Email address
                </Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="name@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  disabled={isLoading}
                  autoComplete="email"
                  className="h-11 rounded-xl"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="password" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Password
                  </Label>
                  <Link
                    href="/forgot-password"
                    className="text-xs font-semibold hover:opacity-80 transition-opacity"
                    style={{ color: "#F38F20" }}
                  >
                    Forgot password?
                  </Link>
                </div>
                <div className="relative">
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    disabled={isLoading}
                    autoComplete="current-password"
                    className="h-11 rounded-xl pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <Button
                type="submit"
                disabled={isLoading}
                className="h-11 w-full rounded-xl font-semibold text-white"
                style={{ backgroundColor: "#F38F20" }}
              >
                {isLoading ? (
                  <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Signing in...</>
                ) : (
                  <>Sign in <ArrowRight className="h-4 w-4 ml-2" /></>
                )}
              </Button>
            </form>

            {/* Sign up */}
            <p className="border-t border-border pt-5 text-center text-sm text-muted-foreground">
              New to Topchart?{" "}
              <Link href="/register" className="font-semibold hover:opacity-80" style={{ color: "#F38F20" }}>
                Create an account
              </Link>
            </p>
          </div>

          {/* Trust badges */}
          <div className="flex items-center justify-center gap-5 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
            <span className="flex items-center gap-1"><ShieldCheck className="h-3.5 w-3.5 text-green-500" />SSL</span>
            <span className="flex items-center gap-1"><Lock className="h-3.5 w-3.5 text-green-500" />256-bit</span>
            <span className="flex items-center gap-1"><ShieldCheck className="h-3.5 w-3.5 text-green-500" />PCI</span>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  )
}

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginPageContent />
    </Suspense>
  )
}
