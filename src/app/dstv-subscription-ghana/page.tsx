import { pageMetadata } from "@/lib/seo/site";
import { ServicePageFrame, ServiceHero } from "@/components/service-page-frame";
import Link from 'next/link'
import { Tv, Zap, Shield, Clock, CheckCircle, CreditCard } from 'lucide-react'

export const metadata = pageMetadata({"title":"DStv subscription payments in Ghana","description":"Explore DStv subscription payments in Ghana. Review available packages, account validation and payment status tools on Topchart.","path":"/dstv-subscription-ghana"});

export default function DSTVLandingPage() {
  return (
    <ServicePageFrame>
      {/* Hero Section */}
      <ServiceHero title="Keep your DStv day going." description="Explore supported bill services, check your account details, and review the total before you continue to payment." category="BILL PAYMENTS" href="/dashboard/bills" kind="bills" />

      {/* Features Section */}
      <section className="border-b border-neutral-200/40 px-4 py-20 sm:px-6">
        <div className="mx-auto max-w-[1200px]">
          <h2 className="text-center text-3xl font-bold text-neutral-900 sm:text-4xl">
            Why Pay DSTV with Topchart?
          </h2>
          <div className="mt-12 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
            {[
              {
                icon: Zap,
                title: 'Instant Activation',
                description: 'Your DSTV subscription is activated instantly after payment. No waiting.',
              },
              {
                icon: Shield,
                title: 'Secure Payment',
                description: 'Pay securely with MTN MoMo, Telecel Cash, AirtelTigo Money, or card.',
              },
              {
                icon: Clock,
                title: '24/7 Service',
                description: 'Renew DSTV anytime, day or night. Our service never sleeps.',
              },
              {
                icon: CreditCard,
                title: 'All Packages',
                description: 'DSTV Access, Family, Compact, Premium, and all other packages.',
              },
              {
                icon: CheckCircle,
                title: 'No Extra Fees',
                description: 'Pay exactly what you see. No hidden charges or extra fees.',
              },
              {
                icon: Tv,
                title: 'Easy Process',
                description: 'Just enter your smart card number and pay. Simple and fast.',
              },
            ].map((feature, i) => (
              <div key={i} className="rounded-2xl border border-neutral-200 bg-white p-8 shadow-sm transition-shadow hover:shadow-md">
                <feature.icon className="mb-4 h-12 w-12 text-blue-600" />
                <h3 className="text-xl font-bold text-neutral-900">{feature.title}</h3>
                <p className="mt-3 text-neutral-600">{feature.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* DSTV Packages */}
      <section className="border-b border-neutral-200/40 px-4 py-20 sm:px-6 bg-neutral-50">
        <div className="mx-auto max-w-[1200px]">
          <h2 className="text-center text-3xl font-bold text-neutral-900 sm:text-4xl">
            DSTV Packages Available
          </h2>
          <p className="mt-4 text-center text-lg text-neutral-600">
            All DSTV packages at the best prices in Ghana
          </p>
          <div className="mt-12 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
            {[
              {
                name: 'DSTV Access',
                price: 'From GHS 25',
                features: ['Affordable entry package', 'Local channels', 'News channels', 'Kids channels'],
              },
              {
                name: 'DSTV Family',
                price: 'From GHS 50',
                features: ['Great for families', 'Sports channels', 'Entertainment', 'Documentaries'],
                popular: true,
              },
              {
                name: 'DSTV Compact',
                price: 'From GHS 75',
                features: ['Popular choice', 'Movie channels', 'Series', 'Sports highlights'],
              },
              {
                name: 'DSTV Compact Plus',
                price: 'From GHS 100',
                features: ['More channels', 'Premium sports', 'International content', 'HD channels'],
              },
              {
                name: 'DSTV Premium',
                price: 'From GHS 150',
                features: ['All channels', '4K Ultra HD', 'Premium sports', 'BoxOffice'],
                premium: true,
              },
              {
                name: 'French Plus',
                price: 'From GHS 60',
                features: ['French content', 'African channels', 'Entertainment', 'Sports'],
              },
            ].map((pkg, i) => (
              <div
                key={i}
                className={`relative rounded-2xl border-2 bg-white p-8 shadow-sm ${
                  pkg.premium ? 'border-blue-600 scale-105' : pkg.popular ? 'border-primary scale-105' : 'border-neutral-200'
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
                      <CheckCircle className="mr-2 h-5 w-5 text-blue-600" />
                      {feature}
                    </li>
                  ))}
                </ul>
                <Link
                  href="/dashboard/bills"
                  className="mt-8 block w-full rounded-lg bg-primary px-6 py-3 text-center font-semibold text-white transition-colors hover:bg-blue-700"
                >
                  Subscribe Now
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="border-b border-neutral-200/40 px-4 py-20 sm:px-6">
        <div className="mx-auto max-w-[1200px]">
          <h2 className="text-center text-3xl font-bold text-neutral-900 sm:text-4xl">
            How to Pay DSTV Subscription
          </h2>
          <div className="mt-12 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                step: '1',
                title: 'Enter Smart Card Number',
                description: 'Provide your DSTV smart card number for account identification.',
              },
              {
                step: '2',
                title: 'Select Package',
                description: 'Choose your preferred DSTV package and subscription duration.',
              },
              {
                step: '3',
                title: 'Make Payment',
                description: 'Pay securely via MTN MoMo, Telecel Cash, AirtelTigo Money, or card.',
              },
              {
                step: '4',
                title: 'Instant Activation',
                description: 'Your DSTV subscription is activated instantly. Watch immediately!',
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

      {/* CTA Section */}
      <section className="px-4 py-20 sm:px-6 bg-primary">
        <div className="mx-auto max-w-[800px] text-center">
          <h2 className="text-3xl font-bold text-white sm:text-4xl">
            Ready to Renew Your DSTV Subscription?
          </h2>
          <p className="mt-4 text-lg text-white">
            Join thousands of Ghanaians paying DSTV on Topchart
          </p>
          <Link
            href="/dashboard/bills"
            className="mt-8 inline-flex items-center justify-center rounded-lg bg-white px-8 py-4 font-semibold text-blue-600 transition-colors hover:bg-neutral-100"
          >
            Pay DSTV Now
            <Tv className="ml-2 h-5 w-5" />
          </Link>
        </div>
      </section>
    </ServicePageFrame>
  )
}
