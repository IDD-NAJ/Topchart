import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'About Us',
  description: 'Learn about Topchart Ghana, its digital services platform, and available airtime and data top-ups for supported networks.',
  openGraph: {
    title: 'About Topchart Ghana',
    description: 'Our mission is to eliminate friction in purchasing digital services, providing enterprise-grade infrastructure for everyone.',
    url: 'https://topchart.store/about',
  },
  alternates: {
    canonical: 'https://topchart.store/about',
  },
}

export default function AboutLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
