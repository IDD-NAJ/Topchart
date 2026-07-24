"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { LogoVideo } from "@/components/logo-video"
import { usePathname } from "next/navigation"
import { useState } from "react"
import {
  Menu,
  LayoutDashboard,
  Wifi,
  History,
  LogOut,
  User,
  Store,
  CreditCard,
  PhoneCall,
  ClipboardList,
  ShoppingCart,
  Package,
  BarChart3,
  Shield,
  Trophy,
  Megaphone,
  MessageSquare,
  ShieldAlert,
  GraduationCap,
  Receipt,
  ChevronRight,
} from "lucide-react"

import { useAuth } from "@/lib/auth-context"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet"
import { NotificationsPanel } from "@/components/notifications-panel"
import { useLiveBalance } from "@/hooks/use-live-balance"
import { formatCurrency } from "@/lib/networks"

const mainNavItems = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { href: "/dashboard/data", label: "Buy Data", icon: Wifi },
  { href: "/dashboard/verification", label: "Foreign Numbers", icon: PhoneCall },
  { href: "/dashboard/verification/history", label: "Verification History", icon: ClipboardList, indent: true },
  { href: "/dashboard/result-checkers", label: "Result Checkers", icon: GraduationCap },
  { href: "/dashboard/bills", label: "Pay Bills", icon: Receipt },
  { href: "/dashboard/history", label: "Transaction History", icon: History },
]

const resellerNavExpanded = [
  { href: "/dashboard/reseller", label: "Dashboard", icon: LayoutDashboard },
  { href: "/dashboard/reseller/purchase", label: "Buy Wholesale", icon: ShoppingCart },
  { href: "/dashboard/reseller/inventory", label: "My Inventory", icon: Package },
  { href: "/dashboard/reseller/marketing", label: "Marketing Tools", icon: Megaphone },
  { href: "/dashboard/reseller/analytics", label: "Analytics", icon: BarChart3 },
  { href: "/dashboard/reseller/security", label: "Security Center", icon: Shield },
  { href: "/dashboard/reseller/tiers", label: "Tier Progress", icon: Trophy },
  { href: "/dashboard/reseller/profile", label: "Profile Settings", icon: User },
]

const resellerNavSimple = [
  { href: "/dashboard/reseller", label: "Reseller Programme", icon: Store },
]

const preferencesNavItems = [
  { href: "/dashboard/profile", label: "Profile Settings", icon: User },
  { href: "/dashboard/wallet", label: "My Wallet", icon: CreditCard },
  { href: "/dashboard/tickets", label: "Support Tickets", icon: MessageSquare },
  { href: "/dashboard/disputes", label: "My Disputes", icon: ShieldAlert },
]

const extraTitleRoutes: { href: string; label: string }[] = [
  { href: "/dashboard/reseller/apply", label: "Reseller Application" },
  { href: "/dashboard/reseller/status", label: "Application Status" },
  { href: "/dashboard/reseller/payment", label: "Reseller Payment" },
  { href: "/dashboard/reseller/payment/callback", label: "Payment Status" },
  { href: "/dashboard/verification/callback", label: "Verification" },
  { href: "/dashboard/scheduled", label: "Scheduled Purchases" },
]

const titleCandidates = [
  ...mainNavItems,
  ...resellerNavExpanded,
  ...resellerNavSimple,
  ...preferencesNavItems,
  ...extraTitleRoutes,
]

function resolvePageTitle(pathname: string | null): string {
  if (!pathname) return "Dashboard"
  let best: { href: string; label: string } | null = null
  for (const item of titleCandidates) {
    if (pathname === item.href || pathname.startsWith(item.href + "/")) {
      if (!best || item.href.length > best.href.length) {
        best = item
      }
    }
  }
  return best?.label ?? "Dashboard"
}

interface DashboardHeaderProps {
  sidebarCollapsed?: boolean
}

export function DashboardHeader({ sidebarCollapsed = false }: DashboardHeaderProps) {
  const pathname = usePathname()
  const router = useRouter()
  const { user, logout } = useAuth()
  const [open, setOpen] = useState(false)
  const [isLoggingOut, setIsLoggingOut] = useState(false)
  const pageTitle = resolvePageTitle(pathname)
  const isReseller = user?.role === "RESELLER"
  const { balance, isValidating: balanceRefreshing } = useLiveBalance()

  const handleLogout = async () => {
    setIsLoggingOut(true)
    try {
      await logout()
      setOpen(false)
      router.push("/login")
    } catch (error) {
      console.error("Logout error:", error)
      setOpen(false)
      router.push("/login")
    } finally {
      setIsLoggingOut(false)
    }
  }

  const initials = [user?.firstName?.[0], user?.lastName?.[0]].filter(Boolean).join("") || "?"

  return (
    <header
      className={cn(
        "fixed right-0 top-0 z-40 transition-all duration-300 ease-out",
        "left-0 lg:left-64",
        sidebarCollapsed && "lg:left-[4.5rem]"
      )}
    >
      {/* Main header bar */}
      <div className="flex h-[60px] items-center justify-between gap-3 border-b border-border/60 bg-background/90 backdrop-blur-xl px-4 md:px-6">

        {/* Left: logo (mobile only) + breadcrumb */}
        <div className="flex min-w-0 flex-1 items-center gap-3">
          {/* Mobile logo */}
          <div className="flex items-center gap-2.5 lg:hidden min-w-0">
            <Link href="/" className="flex shrink-0 items-center">
              <LogoVideo width={88} height={26} className="h-6 w-auto" />
            </Link>
            <span className="text-border/60 shrink-0">/</span>
            <h1 className="truncate text-sm font-semibold text-foreground">{pageTitle}</h1>
          </div>

          {/* Desktop breadcrumb */}
          <div className="hidden lg:flex items-center gap-1.5 min-w-0">
            <span className="text-xs text-muted-foreground font-medium shrink-0">Dashboard</span>
            {pathname !== "/dashboard" && (
              <>
                <ChevronRight className="h-3 w-3 text-muted-foreground/50 shrink-0" />
                <h1 className="text-sm font-semibold text-foreground truncate">{pageTitle}</h1>
              </>
            )}
          </div>
        </div>

        {/* Right: balance + notifications + user avatar + mobile menu */}
        <div className="flex shrink-0 items-center gap-1.5 md:gap-2">
          {/* Live wallet balance chip */}
          {balance !== null && (
            <Link
              href="/dashboard/wallet"
              className={cn(
                "hidden sm:flex items-center gap-2 rounded-full border border-border bg-muted/40 px-3 py-1.5 transition-all hover:bg-muted hover:border-border/80 group",
                balanceRefreshing && "opacity-70"
              )}
            >
              <div className="flex flex-col items-end">
                <span className="text-[10px] leading-none font-medium text-muted-foreground group-hover:text-foreground transition-colors">Wallet</span>
                <span className="text-xs font-bold text-foreground leading-snug">{formatCurrency(balance)}</span>
              </div>
              {balanceRefreshing && (
                <span className="h-1.5 w-1.5 rounded-full bg-primary animate-pulse shrink-0" />
              )}
            </Link>
          )}

          <NotificationsPanel />

          {/* User avatar + name (desktop) */}
          <div className="hidden md:flex items-center gap-2.5 pl-1">
            <div className="text-right min-w-0">
              <p className="text-sm font-semibold text-foreground leading-tight truncate max-w-[140px]">
                {user?.firstName} {user?.lastName}
              </p>
              <p className="text-[10px] text-muted-foreground truncate max-w-[140px] leading-tight">{user?.email}</p>
            </div>
            <button
              onClick={handleLogout}
              disabled={isLoggingOut}
              title="Sign out"
              className={cn(
                "flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-primary/20 bg-primary/10 text-sm font-bold text-primary transition-all hover:border-primary/40 hover:bg-primary/20",
                isLoggingOut && "opacity-60 cursor-not-allowed"
              )}
            >
              {isLoggingOut
                ? <div className="h-3.5 w-3.5 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                : initials}
            </button>
          </div>

          {/* Mobile hamburger */}
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild className="lg:hidden">
              <Button variant="ghost" size="icon" className="h-9 w-9 rounded-full hover:bg-muted">
                <Menu className="h-5 w-5" />
                <span className="sr-only">Open menu</span>
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="flex w-[280px] flex-col p-0 bg-card border-r border-border">
              <SheetTitle className="sr-only">Navigation Menu</SheetTitle>

              {/* Mobile sheet header */}
              <div className="flex items-center gap-3 border-b border-border px-5 h-[60px]">
                <Link href="/" onClick={() => setOpen(false)} className="flex shrink-0 items-center">
                  <LogoVideo width={110} height={32} className="h-8 w-auto" />
                </Link>
              </div>

              <div className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
                <nav className="space-y-0.5">
                  <p className="px-3 mb-2 text-[10px] font-bold uppercase tracking-widest text-muted-foreground/50">Main</p>
                  {mainNavItems.map((item) => {
                    const active = pathname === item.href || (item.href !== "/dashboard" && pathname?.startsWith(item.href + "/"))
                    const Icon = item.icon
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => setOpen(false)}
                        className={cn(
                          "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all",
                          (item as { indent?: boolean }).indent ? "ml-4 py-2 text-xs" : "",
                          active
                            ? "bg-primary/10 text-primary"
                            : "text-muted-foreground hover:bg-muted hover:text-foreground"
                        )}
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                        {item.label}
                      </Link>
                    )
                  })}
                </nav>

                <nav className="space-y-0.5">
                  <p className="px-3 mb-2 text-[10px] font-bold uppercase tracking-widest text-muted-foreground/50">Business</p>
                  {(isReseller ? resellerNavExpanded : resellerNavSimple).map((item) => {
                    const active = pathname === item.href
                    const Icon = item.icon
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => setOpen(false)}
                        className={cn(
                          "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all",
                          active
                            ? "bg-primary/10 text-primary"
                            : "text-muted-foreground hover:bg-muted hover:text-foreground"
                        )}
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                        {item.label}
                      </Link>
                    )
                  })}
                </nav>

                <nav className="space-y-0.5">
                  <p className="px-3 mb-2 text-[10px] font-bold uppercase tracking-widest text-muted-foreground/50">Preferences</p>
                  {preferencesNavItems.map((item) => {
                    const active = pathname === item.href
                    const Icon = item.icon
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => setOpen(false)}
                        className={cn(
                          "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all",
                          active
                            ? "bg-primary/10 text-primary"
                            : "text-muted-foreground hover:bg-muted hover:text-foreground"
                        )}
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                        {item.label}
                      </Link>
                    )
                  })}
                </nav>
              </div>

              {/* Mobile sheet footer */}
              <div className="border-t border-border p-4">
                <div className="flex items-center gap-3 mb-3 px-1">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary text-sm font-bold border border-primary/20">
                    {initials}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-foreground truncate">{user?.firstName} {user?.lastName}</p>
                    <p className="text-[10px] text-muted-foreground truncate">{user?.email}</p>
                  </div>
                </div>
                <Button
                  variant="ghost"
                  onClick={handleLogout}
                  disabled={isLoggingOut}
                  className="h-10 w-full justify-start gap-3 rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                >
                  {isLoggingOut ? (
                    <div className="h-4 w-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <LogOut className="h-4 w-4" />
                  )}
                  <span className="text-sm font-medium">{isLoggingOut ? "Signing out..." : "Sign Out"}</span>
                </Button>
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  )
}
