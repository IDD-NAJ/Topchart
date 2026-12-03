import { pageMetadata } from "@/lib/seo/site";
import { ServicePageFrame, ServiceHero } from "@/components/service-page-frame";
import Link from 'next/link'
import { Wifi, MapPin, Zap, Shield, CheckCircle } from 'lucide-react'

export const metadata = pageMetadata({"title":"Data bundles in Kumasi","description":"Compare MTN, Telecel and AT data bundles for Kumasi, Ghana. Review current plans, pay online and follow your order with Topchart.","path":"/cheap-data-kumasi"});

export default function KumasiDataLandingPage() {
  return (
    <ServicePageFrame>
      {/* Hero Section */}
      <ServiceHero title="Stay connected in Kumasi." description="Find available MTN, Telecel, and AirtelTigo plans, compare the current details, and choose a bundle that fits your day." category="DATA BUNDLES · KUMASI" href="/dashboard/data" kind="data" />

      {/* Kumasi Areas */}
      <section className="border-b border-neutral-200/40 px-4 py-20 sm:px-6">
        <div className="mx-auto max-w-[1200px]">
          <h2 className="text-center text-3xl font-bold text-neutral-900 sm:text-4xl">
            Serving All Kumasi Areas
          </h2>
          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              'Adum',
              'Kejetia',
              'Ahodwo',
              'Santasi',
              'Patasi',
              'Kwadaso',
              'Asokwa',
              'Suame',
              'Afrancho',
              'Bantama',
              'Nhyiaeso',
              'Oforikrom',
            ].map((area, i) => (
              <div key={i} className="rounded-xl border border-neutral-200 bg-white p-4 text-center font-semibold text-neutral-700">
                <MapPin className="mx-auto mb-2 h-5 w-5 text-primary" />
                {area}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="border-b border-neutral-200/40 px-4 py-20 sm:px-6 bg-neutral-50">
        <div className="mx-auto max-w-[1200px]">
          <h2 className="text-center text-3xl font-bold text-neutral-900 sm:text-4xl">
            Why Kumasi Residents Choose Topchart
          </h2>
          <div className="mt-12 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
            {[
              {
                icon: Zap,
                title: 'Instant Delivery',
                description: 'Get your data bundle instantly after payment. No waiting.',
              },
              {
                icon: Shield,
                title: 'Lowest Prices',
                description: 'Cheapest data bundles in Kumasi. Lower than carrier rates.',
              },
              {
                icon: CheckCircle,
                title: 'All Networks',
                description: 'MTN, Telecel, and AirtelTigo data bundles available.',
              },
            ].map((feature, i) => (
              <div key={i} className="rounded-2xl border border-neutral-200 bg-white p-8 shadow-sm">
                <feature.icon className="mb-4 h-12 w-12 text-primary" />
                <h3 className="text-xl font-bold text-neutral-900">{feature.title}</h3>
                <p className="mt-3 text-neutral-600">{feature.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="px-4 py-20 sm:px-6 bg-primary">
        <div className="mx-auto max-w-[800px] text-center">
          <h2 className="text-3xl font-bold text-white sm:text-4xl">
            Ready to Buy Data in Kumasi?
          </h2>
          <Link
            href="/dashboard/data"
            className="mt-8 inline-flex items-center justify-center rounded-lg bg-white px-8 py-4 font-semibold text-primary transition-colors hover:bg-neutral-100"
          >
            Get Started Now
            <Wifi className="ml-2 h-5 w-5" />
          </Link>
        </div>
      </section>
    </ServicePageFrame>
  )
}
