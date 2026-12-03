import { pageMetadata } from "@/lib/seo/site";
import { ServicePageFrame, ServiceHero } from "@/components/service-page-frame";
import Link from 'next/link'
import { Tv, Zap, Shield, Clock, CheckCircle, CreditCard } from 'lucide-react'

export const metadata = pageMetadata({"title":"GOtv payments in Ghana","description":"Explore GOtv subscription payments in Ghana. Check available packages and review account details before paying with Topchart.","path":"/gotv-payment-ghana"});

export default function GOTVLandingPage() {
  return (
    <ServicePageFrame>
      {/* Hero Section */}
      <ServiceHero title="More of your GOtv favourites." description="Explore supported bill services, check your account details, and review the total before you continue to payment." category="BILL PAYMENTS" href="/dashboard/bills" kind="bills" />

      {/* GOtv Packages */}
      <section className="border-b border-neutral-200/40 px-4 py-20 sm:px-6">
        <div className="mx-auto max-w-[1200px]">
          <h2 className="text-center text-3xl font-bold text-neutral-900 sm:text-4xl">
            GOtv Packages Available
          </h2>
          <div className="mt-12 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
            {[
              {
                name: 'GOtv Max',
                price: 'From GHS 30',
                features: ['Premium channels', 'Sports channels', 'Movies', 'HD channels'],
                popular: true,
              },
              {
                name: 'GOtv Jolli',
                price: 'From GHS 20',
                features: ['Great value', 'Entertainment', 'Local content', 'Sports highlights'],
              },
              {
                name: 'GOtv Plus',
                price: 'From GHS 40',
                features: ['More channels', 'Premium sports', 'International content', 'HD channels'],
              },
              {
                name: 'GOtv Smallie',
                price: 'From GHS 15',
                features: ['Affordable option', 'Basic channels', 'News', 'Kids channels'],
              },
              {
                name: 'GOtv Value',
                price: 'From GHS 25',
                features: ['Balanced package', 'Family friendly', 'Entertainment', 'Sports'],
              },
              {
                name: 'GOtv Supa',
                price: 'From GHS 50',
                features: ['All channels', 'Premium content', '4K Ultra HD', 'BoxOffice'],
                premium: true,
              },
            ].map((pkg, i) => (
              <div
                key={i}
                className={`relative rounded-2xl border-2 bg-white p-8 shadow-sm ${
                  pkg.premium ? 'border-orange-600 scale-105' : pkg.popular ? 'border-primary scale-105' : 'border-neutral-200'
                }`}
              >
                {pkg.popular && (
                  <div className="absolute -top-4 left-1/2 -translate-x-1/2 rounded-full bg-primary px-4 py-1 text-sm font-semibold text-white">
                    Most Popular
                  </div>
                )}
                {pkg.premium && (
                  <div className="absolute -top-4 left-1/2 -translate-x-1/2 rounded-full bg-primary px-4 py-1 text-sm font-semibold text-white">
                    Premium
                  </div>
                )}
                <h3 className="text-2xl font-bold text-neutral-900">{pkg.name}</h3>
                <p className="mt-4 text-3xl font-bold text-primary">{pkg.price}</p>
                <ul className="mt-6 space-y-3">
                  {pkg.features.map((feature, j) => (
                    <li key={j} className="flex items-center text-neutral-600">
                      <CheckCircle className="mr-2 h-5 w-5 text-primary" />
                      {feature}
                    </li>
                  ))}
                </ul>
                <Link
                  href="/dashboard/bills"
                  className="mt-8 block w-full rounded-lg bg-primary px-6 py-3 text-center font-semibold text-white transition-colors hover:bg-orange-700"
                >
                  Subscribe Now
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="border-b border-neutral-200/40 px-4 py-20 sm:px-6 bg-neutral-50">
        <div className="mx-auto max-w-[1200px]">
          <h2 className="text-center text-3xl font-bold text-neutral-900 sm:text-4xl">
            Why Pay GOtv with Topchart?
          </h2>
          <div className="mt-12 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
            {[
              {
                icon: Zap,
                title: 'Instant Activation',
                description: 'Your GOtv subscription is activated instantly.',
              },
              {
                icon: Shield,
                title: 'Secure Payment',
                description: 'Pay securely with MTN MoMo, Telecel Cash, AirtelTigo Money.',
              },
              {
                icon: Clock,
                title: '24/7 Service',
                description: 'Renew GOtv anytime, day or night.',
              },
              {
                icon: CheckCircle,
                title: 'No Extra Fees',
                description: 'Pay exactly what you see. No hidden charges.',
              },
              {
                icon: Tv,
                title: 'All Packages',
                description: 'GOtv Max, Jolli, Plus, Smallie, Value, Supa.',
              },
              {
                icon: CreditCard,
                title: 'Easy Process',
                description: 'Enter ICU number and pay. Simple and fast.',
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
            Ready to Pay GOtv Subscription?
          </h2>
          <Link
            href="/dashboard/bills"
            className="mt-8 inline-flex items-center justify-center rounded-lg bg-white px-8 py-4 font-semibold text-primary transition-colors hover:bg-neutral-100"
          >
            Pay GOtv Now
            <Tv className="ml-2 h-5 w-5" />
          </Link>
        </div>
      </section>
    </ServicePageFrame>
  )
}
