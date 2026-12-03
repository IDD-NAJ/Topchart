import { pageMetadata } from "@/lib/seo/site";
import { ServicePageFrame, ServiceHero } from "@/components/service-page-frame";
import Link from 'next/link'
import { Store, TrendingUp, Users, Zap, Shield, CheckCircle } from 'lucide-react'

export const metadata = pageMetadata({"title":"Data reseller programme in Ghana","description":"Explore the Topchart data reseller programme. Review eligibility, available plans and account tools before applying.","path":"/data-reseller-ghana"});

export default function ResellerLandingPage() {
  return (
    <ServicePageFrame>
      {/* Hero Section */}
      <ServiceHero title="Make connection your business." description="Explore the programme, current terms, and account tools for managing your data resale business." category="THE RESELLER PROGRAMME" href="/dashboard/reseller" kind="reseller" />

      {/* Benefits */}
      <section className="border-b border-neutral-200/40 px-4 py-20 sm:px-6">
        <div className="mx-auto max-w-[1200px]">
          <h2 className="text-center text-3xl font-bold text-neutral-900 sm:text-4xl">
            Why Become a Topchart Reseller?
          </h2>
          <div className="mt-12 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
            {[
              {
                icon: TrendingUp,
                title: 'Daily Commissions',
                description: 'Earn daily commissions on every sale. Withdraw your earnings anytime.',
              },
              {
                icon: Shield,
                title: 'White-Label Platform',
                description: 'Launch your own branded storefront with your logo and branding.',
              },
              {
                icon: Zap,
                title: 'Automated Delivery',
                description: 'All products delivered automatically. No manual work required.',
              },
              {
                icon: Users,
                title: '500+ Resellers',
                description: 'Join 500+ active resellers already earning with Topchart.',
              },
              {
                icon: CheckCircle,
                title: 'Wholesale Prices',
                description: 'Get products at wholesale prices and sell at your own markup.',
              },
              {
                icon: Store,
                title: 'All Services',
                description: 'Resell data, airtime, Foreign Numbers, eSIM, gift cards, bills.',
              },
            ].map((benefit, i) => (
              <div key={i} className="rounded-2xl border border-neutral-200 bg-white p-8 shadow-sm transition-shadow hover:shadow-md">
                <benefit.icon className="mb-4 h-12 w-12 text-primary" />
                <h3 className="text-xl font-bold text-neutral-900">{benefit.title}</h3>
                <p className="mt-3 text-neutral-600">{benefit.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="border-b border-neutral-200/40 px-4 py-20 sm:px-6 bg-neutral-50">
        <div className="mx-auto max-w-[1200px]">
          <h2 className="text-center text-3xl font-bold text-neutral-900 sm:text-4xl">
            How to Start Your Reseller Business
          </h2>
          <div className="mt-12 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                step: '1',
                title: 'Sign Up',
                description: 'Create your free reseller account on Topchart.',
              },
              {
                step: '2',
                title: 'Fund Wallet',
                description: 'Add funds to your wallet via MoMo or card.',
              },
              {
                step: '3',
                title: 'Set Prices',
                description: 'Set your own prices and profit margins.',
              },
              {
                step: '4',
                title: 'Start Selling',
                description: 'Start selling and earn daily commissions.',
              },
            ].map((item, i) => (
              <div key={i} className="text-center">
                <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-primary text-2xl font-bold text-white">
                  {item.step}
                </div>
                <h3 className="text-xl font-bold text-neutral-900">{item.title}</h3>
                <p className="mt-3 text-neutral-600">{item.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="px-4 py-20 sm:px-6 bg-primary">
        <div className="mx-auto max-w-[800px] text-center">
          <h2 className="text-3xl font-bold text-white sm:text-4xl">
            Ready to Start Your Reseller Business?
          </h2>
          <p className="mt-4 text-lg text-white/80">
            Join 500+ resellers earning daily with Topchart
          </p>
          <Link
            href="/dashboard/reseller"
            className="mt-8 inline-flex items-center justify-center rounded-lg bg-white px-8 py-4 font-semibold text-primary transition-colors hover:bg-neutral-100"
          >
            Become a Reseller
            <Store className="ml-2 h-5 w-5" />
          </Link>
        </div>
      </section>
    </ServicePageFrame>
  )
}
