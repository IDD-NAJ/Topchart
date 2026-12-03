import { pageMetadata } from "@/lib/seo/site";
import { ServicePageFrame, ServiceHero } from "@/components/service-page-frame";
import Link from 'next/link'
import { Zap, Shield, Clock, CheckCircle, CreditCard, Bolt } from 'lucide-react'

export const metadata = pageMetadata({"title":"ECG electricity payments in Ghana","description":"Explore ECG electricity payments in Ghana. Review supported meter options and payment details on Topchart.","path":"/ecg-payment-ghana"});

export default function ECGPaymentLandingPage() {
  return (
    <ServicePageFrame>
      <ServiceHero title="Electricity. Taken care of." description="Explore supported bill services, check your account details, and review the total before you continue to payment." category="BILL PAYMENTS" href="/dashboard/bills" kind="bills" />

      <section className="border-b border-neutral-200/40 px-4 py-20 sm:px-6">
        <div className="mx-auto max-w-[1200px]">
          <h2 className="text-center text-3xl font-bold text-neutral-900 sm:text-4xl">
            ECG Payment Options
          </h2>
          <div className="mt-12 grid gap-8 sm:grid-cols-2">
            {[
              {
                name: 'ECG Prepaid',
                description: 'Pay for ECG prepaid meters. Enter your meter number and top up instantly.',
                icon: Bolt,
              },
              {
                name: 'ECG Postpaid',
                description: 'Pay ECG postpaid bills. Enter your account number and settle your bill instantly.',
                icon: CreditCard,
              },
            ].map((option, i) => (
              <div key={i} className="rounded-2xl border border-neutral-200 bg-white p-8 shadow-sm hover:shadow-md transition-shadow">
                <option.icon className="mb-4 h-12 w-12 text-primary" />
                <h3 className="text-2xl font-bold text-neutral-900">{option.name}</h3>
                <p className="mt-3 text-neutral-600">{option.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="border-b border-neutral-200/40 px-4 py-20 sm:px-6 bg-neutral-50">
        <div className="mx-auto max-w-[1200px]">
          <h2 className="text-center text-3xl font-bold text-neutral-900 sm:text-4xl">
            Why Pay ECG with Topchart?
          </h2>
          <div className="mt-12 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
            {[
              {
                icon: Zap,
                title: 'Instant Processing',
                description: 'Your ECG payment is processed instantly after payment.',
              },
              {
                icon: Shield,
                title: 'Secure Payment',
                description: 'Pay securely with MTN MoMo, Telecel Cash, AirtelTigo Money.',
              },
              {
                icon: Clock,
                title: '24/7 Service',
                description: 'Pay ECG anytime, day or night.',
              },
              {
                icon: CheckCircle,
                title: 'No Extra Fees',
                description: 'Pay exactly what you see. No hidden charges.',
              },
              {
                icon: Bolt,
                title: 'Both Prepaid & Postpaid',
                description: 'Support for both ECG prepaid meters and postpaid accounts.',
              },
              {
                icon: CreditCard,
                title: 'Easy Process',
                description: 'Enter meter/account number, select amount, pay. Done.',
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

      <section className="px-4 py-20 sm:px-6 bg-primary">
        <div className="mx-auto max-w-[800px] text-center">
          <h2 className="text-3xl font-bold text-white sm:text-4xl">
            Ready to Pay Your ECG Bill?
          </h2>
          <Link
            href="/dashboard/bills"
            className="mt-8 inline-flex items-center justify-center rounded-lg bg-white px-8 py-4 font-semibold text-primary transition-colors hover:bg-neutral-100"
          >
            Pay ECG Now
            <Bolt className="ml-2 h-5 w-5" />
          </Link>
        </div>
      </section>
    </ServicePageFrame>
  )
}
