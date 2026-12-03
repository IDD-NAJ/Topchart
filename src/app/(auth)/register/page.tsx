"use client"

import React, { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { useAuth } from "@/lib/auth-context"
import { GoogleAuthButton } from "@/components/google-auth-button"
import { AuthShell } from "@/components/auth-shell"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Checkbox } from "@/components/ui/checkbox"
import { detectNetwork, type Network } from "@/lib/networks"
import {
  AlertCircle,
  Eye,
  EyeOff,
  Loader2,
  Check,
} from "lucide-react"

const pwChecks = (pw: string) => [
  { label: "12–72 chars", met: pw.length >= 12 && pw.length <= 72 },
  { label: "Number",     met: /\d/.test(pw) },
  { label: "Uppercase",  met: /[A-Z]/.test(pw) },
  { label: "Special",    met: /[^A-Za-z0-9]/.test(pw) },
]

export default function RegisterPage() {
  const router = useRouter()
  const { register } = useAuth()
  const [selectedNetwork, setSelectedNetwork] = useState<Network | null>(null)
  const [form, setForm] = useState({
    firstName: "", lastName: "", email: "", phone: "",
    password: "", confirmPassword: "", agreeToTerms: false, manualReferralCode: "",
  })
  const [showPw, setShowPw]     = useState(false)
  const [error, setError]       = useState("")
  const [isLoading, setIsLoading] = useState(false)

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const ref = params.get("ref") || localStorage.getItem("referral_code") || ""
    if (ref) setForm((f) => ({ ...f, manualReferralCode: ref }))
  }, [])

  useEffect(() => {
    if (form.phone.length >= 3) setSelectedNetwork(detectNetwork(form.phone))
    else setSelectedNetwork(null)
  }, [form.phone])

  const requirements = pwChecks(form.password)
  const allMet       = requirements.every((r) => r.met)
  const pwMatch      = form.password && form.confirmPassword && form.password === form.confirmPassword

  const set = (key: string) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setForm((f) => ({ ...f, [key]: e.target.value }))
    setError("")
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError("")
    if (!form.firstName || !form.lastName || !form.email || !form.phone || !form.password) {
      setError("Please fill in all required fields")
      return
    }
    if (!allMet) { setError("Please meet all password requirements"); return }
    if (form.password !== form.confirmPassword) { setError("Passwords do not match"); return }
    if (!form.agreeToTerms) { setError("You must agree to the Terms and Privacy Policy"); return }
    if (!/^0[2-5][0-9]\d{7}$/.test(form.phone)) { setError("Enter a valid Ghanaian phone number (e.g. 0241234567)"); return }

    setIsLoading(true)
    try {
      const result = await register({
        email:        form.email,
        password:     form.password,
        firstName:    form.firstName,
        lastName:     form.lastName,
        phone:        form.phone,
        referralCode: form.manualReferralCode || undefined,
      })
      if (result.success) {
        localStorage.removeItem("referral_code")
        router.replace("/dashboard")
      } else {
        setError(result.error || "Registration failed")
        setIsLoading(false)
      }
    } catch {
      setError("Something went wrong. Please try again.")
      setIsLoading(false)
    }
  }

  return <AuthShell register><div className="auth-heading"><p className="eyebrow">MAKE YOURSELF AT HOME</p><h1>Your connection starts here.</h1><p>Create an account to buy, track, and manage your essentials.</p></div><GoogleAuthButton /><div className="auth-divider"><span />or register with email<span /></div>{error && <div role="alert" className="auth-error"><AlertCircle size={18} />{error}</div>}            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="firstName" className="text-sm font-medium">First name</Label>
                  <Input id="firstName" autoComplete="given-name" placeholder="John" value={form.firstName} onChange={set("firstName")} required disabled={isLoading} className="h-11 rounded-xl" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="lastName" className="text-sm font-medium">Last name</Label>
                  <Input id="lastName" autoComplete="family-name" placeholder="Doe" value={form.lastName} onChange={set("lastName")} required disabled={isLoading} className="h-11 rounded-xl" />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="email" className="text-sm font-medium">Email address</Label>
                <Input id="email" type="email" placeholder="name@example.com" value={form.email} onChange={set("email")} required disabled={isLoading} autoComplete="email" className="h-11 rounded-xl" />
              </div>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="phone" className="text-sm font-medium">Phone number</Label>
                  {selectedNetwork && (
                    <span
                      className="rounded-full px-2 py-0.5 text-xs font-bold"
                      style={{ backgroundColor: "#eaf1fc", color: "#1648a3" }}
                    >
                      Likely {selectedNetwork.name}
                    </span>
                  )}
                </div>
                <Input
                  id="phone"
                  type="tel"
                  placeholder="0241234567"
                  value={form.phone}
                  onChange={set("phone")}
                  required
                  disabled={isLoading}
                  maxLength={10}
                  className="h-11 rounded-xl"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="password" className="text-sm font-medium">Password</Label>
                <div className="relative">
                  <Input
                    id="password" autoComplete="new-password" minLength={12} maxLength={72}
                    type={showPw ? "text" : "password"}
                    placeholder="••••••••"
                    value={form.password}
                    onChange={set("password")}
                    required
                    disabled={isLoading}
                    className="h-11 rounded-xl pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPw(!showPw)}
                    className="password-toggle"
                    aria-label={showPw ? "Hide password" : "Show password"} aria-pressed={showPw}
                  >
                    {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {form.password && (
                  <div className="space-y-2">
                    <div className="h-1 w-full rounded-full bg-muted overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${(requirements.filter((r) => r.met).length / 4) * 100}%`,
                          backgroundColor: requirements.filter((r) => r.met).length < 2 ? "#ef4444" : requirements.filter((r) => r.met).length < 4 ? "#1648a3" : "#22c55e",
                        }}
                      />
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {requirements.map((r) => (
                        <span
                          key={r.label}
                          className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold uppercase tracking-wider"
                          style={r.met
                            ? { backgroundColor: "rgba(22,72,163,0.12)", color: "#1648a3" }
                            : { backgroundColor: "var(--muted)", color: "var(--muted-foreground)" }
                          }
                        >
                          <Check className={`h-2.5 w-2.5 ${r.met ? "" : "opacity-20"}`} />
                          {r.label}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="confirmPw" className="text-sm font-medium">Confirm password</Label>
                  {form.confirmPassword && (
                    <span className={`text-xs font-semibold ${pwMatch ? "text-green-500" : "text-destructive"}`}>
                      {pwMatch ? "Match" : "No match"}
                    </span>
                  )}
                </div>
                <Input
                  id="confirmPw" autoComplete="new-password"
                  type="password"
                  placeholder="••••••••"
                  value={form.confirmPassword}
                  onChange={set("confirmPassword")}
                  required
                  disabled={isLoading}
                  className="h-11 rounded-xl"
                />
              </div>

<details className="auth-optional"><summary>Have a referral code? <span>Optional</span></summary>
              <div className="space-y-1.5">
                <Label htmlFor="referral" className="text-sm font-medium">
                  Referral code <span className="normal-case font-normal opacity-60">(optional)</span>
                </Label>
                <Input
                  id="referral"
                  placeholder="Enter code"
                  value={form.manualReferralCode}
                  onChange={set("manualReferralCode")}
                  disabled={isLoading}
                  className="h-11 rounded-xl uppercase placeholder:normal-case"
                />
              </div>

</details>
              <div className="flex items-start gap-3">
                <Checkbox
                  id="terms"
                  checked={form.agreeToTerms}
                  onCheckedChange={(c) => setForm((f) => ({ ...f, agreeToTerms: !!c }))}
                  disabled={isLoading}
                  className="mt-1 size-5 shrink-0"
                />
                <Label htmlFor="terms" className="block flex-1 text-sm text-muted-foreground leading-6 cursor-pointer">
                  I agree to the{" "}
                  <Link href="/terms" className="auth-text-link" >Terms of Service</Link>
                  {" "}and{" "}
                  <Link href="/privacy" className="auth-text-link" >Privacy Policy</Link>
                </Label>
              </div>

              <Button
                type="submit"
                disabled={isLoading || !allMet || !form.agreeToTerms}
                className="auth-submit"

              >
                {isLoading ? (
                  <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Creating account...</>
                ) : (
                  <>Create account</>
                )}
              </Button>
            </form><p className="auth-switch">Already have an account? <Link href="/login">Sign in</Link></p></AuthShell>;
}
