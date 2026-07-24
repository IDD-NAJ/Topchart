"use client"

import React, { useState } from "react"
import Link from "next/link"
import { Shield, Users, LogOut, Menu, LayoutDashboard, Activity, ChevronRight } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet"
import { cn } from "@/lib/utils"
import { usePathname } from "next/navigation"
import { useAuth } from "@/lib/auth-context"

const adminNavItems = [
  { href: "/admin", label: "Overview", icon: Activity },
]

export default function AdminHeader() {
  const [open, setOpen] = useState(false)
  const pathname = usePathname()
  const { logout, user } = useAuth()

  const handleSignOut = async () => {
    setOpen(false)
    await logout()
    window.location.assign("/login")
  }

  const initials = [user?.firstName?.[0], user?.lastName?.[0]].filter(Boolean).join("") || "A"

  // Resolve current page label for breadcrumb
  const currentPage = adminNavItems.find((i) => pathname === i.href || pathname?.startsWith(i.href + "/"))

  return (
    <header className="fixed top-0 left-0 right-0 z-50 h-[60px] border-b border-border/60 bg-background/90 backdrop-blur-xl">
      <div className="h-full max-w-full px-4 md:px-6 flex items-center justify-between gap-4">

        {/* Left: brand + breadcrumb */}
        <div className="flex items-center gap-3 min-w-0">
          <Link href="/admin" className="flex items-center gap-2.5 group shrink-0">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent/15 border border-accent/25 group-hover:bg-accent/20 transition-colors">
              <Shield className="h-4 w-4 text-accent" />
            </div>
            <span className="text-sm font-bold tracking-tight text-foreground hidden sm:inline">Admin</span>
          </Link>

          {/* Breadcrumb separator + page name */}
          {currentPage && pathname !== "/admin" && (
            <>
              <ChevronRight className="h-3.5 w-3.5 text-muted-foreground/50 shrink-0" />
              <span className="text-sm font-semibold text-foreground truncate">{currentPage.label}</span>
            </>
          )}
          {pathname === "/admin" && (
            <>
              <ChevronRight className="h-3.5 w-3.5 text-muted-foreground/50 shrink-0 hidden sm:inline" />
              <span className="text-sm font-semibold text-foreground hidden sm:inline">Overview</span>
            </>
          )}
        </div>

        {/* Right: actions + avatar */}
        <div className="flex items-center gap-1.5">
          {/* Desktop actions */}
          <div className="hidden md:flex items-center gap-1">
            <Button
              variant="ghost"
              size="sm"
              asChild
              className="h-8 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted gap-1.5"
            >
              <Link href="/dashboard">
                <Users className="w-3.5 h-3.5" />
                User View
              </Link>
            </Button>
            <div className="h-4 w-px bg-border mx-1" />
            <Button
              variant="ghost"
              size="sm"
              onClick={handleSignOut}
              className="h-8 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 gap-1.5"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </Button>
          </div>

          {/* Admin avatar chip */}
          <div className="hidden md:flex items-center gap-2 ml-1 pl-2 border-l border-border">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-accent/15 border border-accent/25 text-xs font-bold text-accent">
              {initials}
            </div>
          </div>

          {/* Mobile hamburger */}
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild className="md:hidden">
              <Button variant="ghost" size="icon" className="h-9 w-9 rounded-full hover:bg-muted">
                <Menu className="h-5 w-5" />
                <span className="sr-only">Open admin menu</span>
              </Button>
            </SheetTrigger>
            <SheetContent side="right" className="w-[280px] bg-card border-l border-border p-0 flex flex-col">
              <div className="flex items-center gap-3 border-b border-border px-5 h-[60px]">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent/15 border border-accent/25">
                  <Shield className="h-4 w-4 text-accent" />
                </div>
                <SheetTitle className="text-base font-bold">Admin Console</SheetTitle>
              </div>

              <div className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
                <nav className="space-y-0.5">
                  <p className="px-3 mb-2 text-[10px] font-bold uppercase tracking-widest text-muted-foreground/50">Navigation</p>
                  {adminNavItems.map((item) => {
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
                            ? "bg-accent/10 text-accent"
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
                  <p className="px-3 mb-2 text-[10px] font-bold uppercase tracking-widest text-muted-foreground/50">Actions</p>
                  <Link
                    href="/dashboard"
                    onClick={() => setOpen(false)}
                    className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all text-muted-foreground hover:bg-muted hover:text-foreground"
                  >
                    <LayoutDashboard className="h-4 w-4 shrink-0" />
                    Switch to User View
                  </Link>
                </nav>
              </div>

              <div className="border-t border-border p-4">
                <div className="flex items-center gap-3 mb-3 px-1">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent/15 border border-accent/25 text-accent text-sm font-bold">
                    {initials}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-foreground truncate">{user?.firstName} {user?.lastName}</p>
                    <p className="text-[10px] text-muted-foreground truncate">{user?.email}</p>
                  </div>
                </div>
                <Button
                  variant="ghost"
                  onClick={handleSignOut}
                  className="h-10 w-full justify-start gap-3 rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                >
                  <LogOut className="h-4 w-4" />
                  <span className="text-sm font-medium">Sign Out</span>
                </Button>
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  )
}
