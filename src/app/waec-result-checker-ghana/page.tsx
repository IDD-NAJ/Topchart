import { pageMetadata } from "@/lib/seo/site";
import { ServicePageFrame, ServiceHero } from "@/components/service-page-frame";
import Link from 'next/link'
import { GraduationCap, Zap, Shield, Clock, CheckCircle, FileText } from 'lucide-react'

export const metadata = pageMetadata({"title":"WAEC result checkers in Ghana","description":"Explore WAEC result checkers in Ghana. Review checker availability, pricing and usage instructions with Topchart.","path":"/waec-result-checker-ghana"});

export default function WAECCheckerLandingPage() {
  return (
    <ServicePageFrame>
      {/* Hero Section */}
      <ServiceHero title="Your next chapter awaits." description="Find available result-checker vouchers and review the details for your examination before making a purchase." category="EXAM RESULT CHECKERS" href="/dashboard/result-checkers" kind="results" />

      {/* Exam Types */}
      <section className="border-b border-neutral-200/40 px-4 py-20 sm:px-6">
        <div className="mx-auto max-w-[1200px]">
          <h2 className="text-center text-3xl font-bold text-neutral-900 sm:text-4xl">
            Result Checkers Available
          </h2>
          <div className="mt-12 grid gap-8 sm:grid-cols-3">
            {[
              {
                name: 'WAEC WASSCE',
                description: 'West African Senior School Certificate Examination checker.',
                icon: GraduationCap,
              },
              {
                name: 'BECE',
                description: 'Basic Education Certificate Examination checker.',
                icon: FileText,
              },
              {
                name: 'NOVDEC',
                description: 'November/December private candidates checker.',
                icon: FileText,
              },
            ].map((exam, i) => (
              <div key={i} className="rounded-2xl border border-neutral-200 bg-white p-8 text-center shadow-sm hover:shadow-md transition-shadow">
                <exam.icon className="mx-auto mb-4 h-12 w-12 text-primary" />
                <h3 className="text-xl font-bold text-neutral-900">{exam.name}</h3>
                <p className="mt-3 text-neutral-600">{exam.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="border-b border-neutral-200/40 px-4 py-20 sm:px-6 bg-neutral-50">
        <div className="mx-auto max-w-[1200px]">
          <h2 className="text-center text-3xl font-bold text-neutral-900 sm:text-4xl">
            Why Buy WAEC Checker from Topchart?
          </h2>
          <div className="mt-12 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
            {[
              {
                icon: Zap,
                title: 'Instant PIN Delivery',
                description: 'Get your WAEC checker PIN instantly after payment.',
              },
              {
                icon: Shield,
                title: 'Secure Payment',
                description: 'Pay securely with MTN MoMo, Telecel Cash, AirtelTigo Money.',
              },
              {
                icon: Clock,
                title: '24/7 Availability',
                description: 'Buy result checker anytime, day or night.',
              },
              {
                icon: CheckCircle,
                title: 'Valid PINs',
                description: 'All PINs are valid and verified from WAEC.',
              },
              {
                icon: FileText,
                title: 'Serial Number Included',
                description: 'Get both PIN and serial number for complete access.',
              },
              {
                icon: GraduationCap,
                title: 'Wholesale for Resellers',
                description: 'Resellers get wholesale prices on bulk purchases.',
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

      {/* How It Works */}
      <section className="border-b border-neutral-200/40 px-4 py-20 sm:px-6">
        <div className="mx-auto max-w-[1200px]">
          <h2 className="text-center text-3xl font-bold text-neutral-900 sm:text-4xl">
            How to Check Your Results
          </h2>
          <div className="mt-12 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                step: '1',
                title: 'Buy Checker',
                description: 'Purchase WAEC result checker voucher from Topchart.',
              },
              {
                step: '2',
                title: 'Get PIN',
                description: 'Receive instant PIN and serial number after payment.',
              },
              {
                step: '3',
                title: 'Visit WAEC Portal',
                description: 'Go to WAEC result checking portal with your details.',
              },
              {
                step: '4',
                title: 'Check Results',
                description: 'Enter PIN and serial number to view your results.',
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
            Ready to Check Your WAEC Results?
          </h2>
          <Link
            href="/dashboard/result-checkers"
            className="mt-8 inline-flex items-center justify-center rounded-lg bg-white px-8 py-4 font-semibold text-primary transition-colors hover:bg-neutral-100"
          >
            Buy WAEC Checker
            <GraduationCap className="ml-2 h-5 w-5" />
          </Link>
        </div>
      </section>
    </ServicePageFrame>
  )
}
