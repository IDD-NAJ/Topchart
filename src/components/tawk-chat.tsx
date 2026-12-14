"use client"

import { useEffect, useState } from "react"
import { usePathname } from "next/navigation"
import dynamic from "next/dynamic"

// @ts-ignore — upstream package does not provide TypeScript declarations
const TawkMessengerReact = dynamic<{ propertyId: string; widgetId: string }>(() => import("@tawk.to/tawk-messenger-react"), { ssr: false })

export function TawkChat() {
  const propertyId = process.env.NEXT_PUBLIC_TAWK_PROPERTY_ID?.trim()
  const widgetId = process.env.NEXT_PUBLIC_TAWK_WIDGET_ID?.trim()
  const pathname = usePathname()
  const [ready, setReady] = useState(false)
  const isAdminRoute = pathname?.startsWith("/admin")

  useEffect(() => {
    if (isAdminRoute) return
    const timer = window.setTimeout(() => setReady(true), 1500)
    return () => window.clearTimeout(timer)
  }, [isAdminRoute])

  if (!ready || isAdminRoute || !propertyId || !widgetId || propertyId === "your-tawk-property-id" || widgetId === "your-tawk-widget-id") return null

  return <TawkMessengerReact propertyId={propertyId} widgetId={widgetId} />
}
