"use client";
import { SurfaceMotion } from "./surface-motion";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
export function PageSurface({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const kind = pathname.startsWith("/admin") ? "admin" : pathname.startsWith("/dashboard") ? "customer" : /^\/(?:login|register|forgot-password|reset-password|auth)(?:\/|$)/.test(pathname) ? "auth" : /^\/(?:checkout|track|receipt|reseller)(?:\/|$)/.test(pathname) ? "commerce" : /^\/(?:terms|privacy)$/.test(pathname) ? "legal" : pathname === "/" || pathname === "/support" ? "brand" : /^\/(?:about|faq|careers|press|blog)(?:\/|$)/.test(pathname) ? "editorial" : "service";
  return <SurfaceMotion className={`site-surface surface-${kind}`} kind={kind}>{children}</SurfaceMotion>;
}
