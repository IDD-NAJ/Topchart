"use client";
import { accountSections, controlSections } from "@/lib/platform/catalog";


import { ChevronRight,LayoutDashboard,Search,X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useId,useState } from "react";

const customerPages = [
  ...accountSections.map(item => [`/dashboard/${item.key}`, item.title]),
  ["/dashboard", "Overview"], ["/dashboard/data", "Buy data"], ["/dashboard/bills", "Pay bills"],
  ["/dashboard/verification", "Foreign numbers"], ["/dashboard/verification/history", "Verification history"],
  ["/dashboard/result-checkers", "Result checkers"], ["/dashboard/wallet", "Wallet"],
  ["/dashboard/history", "Transactions"], ["/dashboard/scheduled", "Recurring purchases"],
  ["/dashboard/reseller", "Reseller programme"], ["/dashboard/reseller/inventory", "Reseller inventory"],
  ["/dashboard/profile", "Profile settings"], ["/dashboard/tickets", "Support tickets"], ["/dashboard/faq", "Help and FAQ"],
];
const adminPages = [
  ["/admin/control", "Operations centre"],
  ...controlSections.map(item => [`/admin/control/${item.key}`, item.title]),
  ["/admin", "Overview"], ["/admin/users", "Users"], ["/admin/orders", "Orders"],
  ["/admin/transactions", "Transactions"], ["/admin/guest-orders", "Guest orders"], ["/admin/analytics", "Analytics"],
  ["/admin/data-bundles", "Data bundles"], ["/admin/networks", "Networks"], ["/admin/resellers", "Resellers"],
  ["/admin/verification", "Verification"], ["/admin/verification-pricing", "Verification pricing"],
  ["/admin/media", "Media library"], ["/admin/cms", "Content management"], ["/admin/audit", "Audit logs"],
  ["/admin/service-status", "Service status"], ["/admin/config", "Configuration"], ["/admin/settings", "Settings"],
];

export function WorkspaceToolbar({ admin = false }: { admin?: boolean }) {
  const pathname = usePathname();
  const [query, setQuery] = useState("");
  const id = useId();
  const pages = admin ? adminPages : customerPages;
  const current = pages.find(([href]) => href === pathname)?.[1] || pathname.split("/").pop()?.replace(/-/g, " ") || "Overview";
  const results = query.trim() ? pages.filter(([, title]) => title.toLowerCase().includes(query.toLowerCase().trim())) : [];

  return (
    <div className="workspace-toolbar">
      <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-2 text-sm text-muted-foreground">
        <Link href={admin ? "/admin" : "/dashboard"} aria-label={admin ? "Admin overview" : "Dashboard overview"} className="rounded-md p-2 hover:bg-muted focus-visible:outline-2 focus-visible:outline-primary"><LayoutDashboard className="size-4" /></Link>
        <ChevronRight className="size-3 shrink-0" aria-hidden="true" />
        <span aria-current="page" className="truncate font-medium capitalize text-foreground">{current}</span>
      </nav>
      <div className="relative w-full sm:w-72">
        <label htmlFor={id} className="sr-only">Find a page</label>
        <Search className="pointer-events-none absolute left-3 top-3 size-4 text-muted-foreground" aria-hidden="true" />
        <input id={id} type="search" value={query} onChange={event => setQuery(event.target.value)} onKeyDown={event => { if (event.key === "Escape") setQuery(""); }} placeholder="Find a page…" aria-controls={`${id}-results`} aria-expanded={Boolean(query)} className="h-10 w-full rounded-xl border border-border bg-background pl-10 pr-9 text-sm outline-none transition-shadow focus:border-primary focus:ring-2 focus:ring-primary/15" />
        {query && <button type="button" onClick={() => setQuery("")} aria-label="Clear search" className="absolute right-2 top-2 rounded p-1 text-muted-foreground hover:bg-muted"><X className="size-4" /></button>}
        {query && <div id={`${id}-results`} className="absolute right-0 top-12 z-40 max-h-80 w-full overflow-y-auto rounded-xl border bg-card p-2 shadow-xl" role="region" aria-label="Matching pages">
          {results.length ? results.map(([href, title]) => <Link key={href} href={href} onClick={() => setQuery("")} className="block rounded-lg px-3 py-3 text-sm hover:bg-muted focus-visible:bg-muted focus-visible:outline-none">{title}</Link>) : <p className="p-3 text-sm text-muted-foreground">No pages found. Try “wallet” or “settings”.</p>}
        </div>}
      </div>
    </div>
  );
}
