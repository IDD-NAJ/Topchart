import { pageMetadata } from "@/lib/seo/site";
import { ServicePageFrame, ServiceHero } from "@/components/service-page-frame";
import Link from 'next/link'
import { Wifi, Zap, Shield, Clock, CheckCircle, Smartphone } from 'lucide-react'

export const metadata = pageMetadata({"title":"MTN data bundles in Ghana","description":"Compare MTN data bundles in Ghana. Check available plans, current prices and payment options before ordering with Topchart.","path":"/cheap-mtn-data-ghana"});

export default function MTNDataLandingPage() {
  return (
    <ServicePageFrame>
      {/* Hero Section */}
      <ServiceHero title="MTN data bundles." description="Find available MTN plans, compare the current details, and choose a bundle that fits your day." category="DATA BUNDLES IN GHANA" href="/dashboard/data" kind="data" network="MTN" />

      {/* Features Section */}
      <section className="border-b border-neutral-200/40 px-4 py-20 sm:px-6">
        <div className="mx-auto max-w-[1200px]">
          <h2 className="text-center text-3xl font-bold text-neutral-900 sm:text-4xl">
            Why Buy MTN Data from Topchart?
          </h2>
          <div className="mt-12 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
            {[
              {
                icon: Zap,
                title: 'Instant Delivery',
                description: 'Get your MTN data bundle instantly after payment. No waiting, no delays.',
              },
              {
                icon: Shield,
                title: 'Lowest Prices',
                description: 'Cheapest MTN data bundles in Ghana. Lower than direct carrier rates.',
              },
              {
                icon: Clock,
                title: '24/7 Service',
                description: 'Buy MTN data anytime, day or night. Our service never sleeps.',
              },
              {
                icon: Smartphone,
                title: 'MTN MoMo Payment',
                description: 'Pay securely with MTN Mobile Money. Fast and convenient.',
              },
              {
                icon: CheckCircle,
                title: 'Non-Expiry Options',
                description: 'Choose from non-expiry bundles that do not expire.',
              },
              {
                icon: Wifi,
                title: 'All Bundle Types',
                description: 'Daily, weekly, monthly, and mega bundles available.',
              },
            ].map((feature, i) => (
              <div key={i} className="rounded-2xl border border-neutral-200 bg-white p-8 shadow-sm transition-shadow hover:shadow-md">
                <feature.icon className="mb-4 h-12 w-12 text-[#FFCC00]" />
                <h3 className="text-xl font-bold text-neutral-900">{feature.title}</h3>
                <p className="mt-3 text-neutral-600">{feature.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* MTN Data Plans */}
      <section className="border-b border-neutral-200/40 px-4 py-20 sm:px-6 bg-neutral-50">
        <div className="mx-auto max-w-[1200px]">
          <h2 className="text-center text-3xl font-bold text-neutral-900 sm:text-4xl">
            MTN Data Bundle Plans
          </h2>
          <p className="mt-4 text-center text-lg text-neutral-600">
            Choose the perfect MTN data plan for your needs
          </p>
          <div className="mt-12 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { size: '50MB', price: 'GHS 1', validity: '1 Day', type: 'Daily' },
              { size: '150MB', price: 'GHS 2', validity: '1 Day', type: 'Daily' },
              { size: '350MB', price: 'GHS 5', validity: '7 Days', type: 'Weekly' },
              { size: '1GB', price: 'GHS 10', validity: '7 Days', type: 'Weekly' },
              { size: '2GB', price: 'GHS 20', validity: '30 Days', type: 'Monthly' },
              { size: '4GB', price: 'GHS 35', validity: '30 Days', type: 'Monthly' },
              { size: '6GB', price: 'GHS 50', validity: '30 Days', type: 'Monthly' },
              { size: '10GB', price: 'GHS 75', validity: '30 Days', type: 'Monthly' },
            ].map((plan, i) => (
              <div key={i} className="rounded-2xl border-2 border-[#FFCC00]/20 bg-white p-6 text-center shadow-sm hover:shadow-md transition-shadow">
                <div className="mb-2 inline-block rounded-full bg-[#FFCC00]/20 px-3 py-1 text-xs font-semibold text-[#FFCC00]">
                  {plan.type}
                </div>
                <h3 className="text-3xl font-bold text-neutral-900">{plan.size}</h3>
                <p className="mt-2 text-neutral-600">{plan.validity}</p>
                <p className="mt-4 text-2xl font-bold text-primary">{plan.price}</p>
                <Link
                  href="/dashboard/data"
                  className="mt-6 block w-full rounded-lg bg-[#FFCC00] px-4 py-2 text-center font-semibold text-neutral-900 transition-colors hover:bg-[#FFCC00]/90"
                >
                  Buy Now
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="px-4 py-20 sm:px-6 bg-[#FFCC00]">
        <div className="mx-auto max-w-[800px] text-center">
          <h2 className="text-3xl font-bold text-neutral-900 sm:text-4xl">
            Ready to Buy Cheap MTN Data?
          </h2>
          <p className="mt-4 text-lg text-neutral-700">
            Explore current MTN plans on Topchart
          </p>
          <Link
            href="/dashboard/data"
            className="mt-8 inline-flex items-center justify-center rounded-lg bg-neutral-900 px-8 py-4 font-semibold text-white transition-colors hover:bg-neutral-800"
          >
            Buy MTN Data Now
            <Smartphone className="ml-2 h-5 w-5" />
          </Link>
        </div>
      </section>
    </ServicePageFrame>
  )
}
