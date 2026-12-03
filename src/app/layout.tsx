import { DEFAULT_DESCRIPTION, SITE_URL, organizationGraph, robotsMetadata } from "@/lib/seo/site";
import { JsonLd } from "@/components/seo/json-ld";
import { PageSurface } from "@/components/page-surface";
import { PreferencesBridge } from "@/components/platform/preferences-bridge"
import { MotionPreferences } from "@/components/motion-preferences"
import { TawkChat } from '@/components/tawk-chat'
import { WhatsAppFAB } from '@/components/whatsapp-fab'
import { AuthProvider } from '@/lib/auth-context'
import '@fontsource-variable/inter'
import '@fontsource-variable/space-grotesk/index.css'
import '@fontsource/dm-serif-display'
import '@fontsource/great-vibes/400.css'
import { Analytics } from '@vercel/analytics/next'
import type { Metadata, Viewport } from 'next'
import Script from 'next/script'
import React from "react"
import './globals.css'

// Fallback standard CSS variable system for Great Vibes (fixes Turbopack internal/font compilation network flake issues)

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: "Data bundles & digital essentials | Topchart Ghana", template: "%s | Topchart Ghana" },
  description: DEFAULT_DESCRIPTION,
  applicationName: "Topchart",
  authors: [{ name: "Topchart", url: SITE_URL }],
  creator: "Topchart", publisher: "Topchart",
  robots: robotsMetadata(),
  openGraph: { type: "website", locale: "en_GH", siteName: "Topchart", title: "Data bundles & digital essentials | Topchart Ghana", description: DEFAULT_DESCRIPTION, images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: "Topchart — everyday, connected" }] },
  twitter: { card: "summary_large_image", images: ["/opengraph-image"] },
  icons: { icon: [{ url: "/favicon.svg", type: "image/svg+xml" }], shortcut: "/favicon.ico", apple: "/icon.png" },
  verification: process.env.GOOGLE_SITE_VERIFICATION ? { google: process.env.GOOGLE_SITE_VERIFICATION } : undefined,
}


export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  userScalable: true,
  themeColor: '#1648a3',
  colorScheme: 'light dark',
  viewportFit: 'cover',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" data-scroll-behavior="smooth" suppressHydrationWarning>
      <body className="font-sans antialiased overflow-x-hidden" suppressHydrationWarning>
        <JsonLd data={organizationGraph} />
        <MotionPreferences><AuthProvider><PreferencesBridge />

            <PageSurface>{children}</PageSurface>

          <TawkChat />
          <WhatsAppFAB />
        </AuthProvider></MotionPreferences>
        {process.env.NEXT_PUBLIC_GOOGLE_ADS_ENABLED === "true" && /^AW-\d+$/.test(process.env.NEXT_PUBLIC_GOOGLE_ADS_ID || "") && (
          <>
            <Script
              id="gtag-base"
              strategy="afterInteractive"
              src={`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(process.env.NEXT_PUBLIC_GOOGLE_ADS_ID || 'AW-18200576208')}`}
            />
            <Script
              id="gtag-init"
              strategy="afterInteractive"
              dangerouslySetInnerHTML={{
                __html: `
                  window.dataLayer = window.dataLayer || [];
                  function gtag(){dataLayer.push(arguments);}
                  gtag('js', new Date());
                  gtag('config', '${process.env.NEXT_PUBLIC_GOOGLE_ADS_ID}');
                `,
              }}
            />
          </>
        )}
        <Analytics />
        {/* Client-side error tracking disabled to prevent noise */}
      </body>
    </html>
  )
}
