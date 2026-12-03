import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import { Header } from '@/components/header'
import { Footer } from '@/components/footer'
import { pageMetadata } from "@/lib/seo/site"
import { JsonLd } from '@/components/seo/json-ld'

type Props = {
  params: Promise<{ slug: string }>
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  
  const isProgrammatic = slug === "buy-data-bundles-ghana";

  if (!isProgrammatic) {
    return {}
  }

  return pageMetadata({ title: "Data bundles in Ghana", description: "Compare MTN, Telecel and AT data bundles in Ghana. Review current plans, payment options and order tracking on Topchart.", path: `/${slug}` });
}

export default async function ProgrammaticPage({ params }: Props) {
  const { slug } = await params

  // Verify slug format to avoid catching random invalid paths
  const isProgrammatic = slug === "buy-data-bundles-ghana";

  if (!isProgrammatic) {
    notFound()
  }

  const formattedTitle = slug.split('-').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ')

  const breadcrumbSchema = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      {
        '@type': 'ListItem',
        position: 1,
        name: 'Home',
        item: 'https://topchart.store'
      },
      {
        '@type': 'ListItem',
        position: 2,
        name: formattedTitle,
        item: `https://topchart.store/${slug}`
      }
    ]
  }


  return (
    <div className="min-h-screen flex flex-col bg-white">
      <Header />
      <JsonLd data={breadcrumbSchema} />

      <main className="flex-1 pt-[72px]">
        {/* HERO SECTION */}
        <section className="bg-[#0d1627] text-white py-20 px-6">
          <div className="max-w-4xl mx-auto text-center">
            <h1 className="text-4xl md:text-6xl font-bold mb-6 text-balance">
              {formattedTitle}
            </h1>
            <p className="text-lg text-white/70 max-w-2xl mx-auto">
              Looking for fast, cheap, and secure <strong>{slug.replace(/-/g, ' ')}</strong>? You are in the right place. Review available bundles and delivery details before ordering.
            </p>
            <div className="mt-8">
              <a href="/checkout" className="inline-block bg-primary text-white font-semibold py-3 px-8 rounded-full shadow-lg hover:shadow-xl transition-all hover:scale-105">
                Compare current plans
              </a>
            </div>
          </div>
        </section>

        {/* CONTENT & INTERNAL LINKS */}
        <section className="py-20 px-6 bg-gray-50">
          <div className="max-w-3xl mx-auto space-y-12">
            <div>
              <h2 className="text-3xl font-bold mb-4">Why choose us for {formattedTitle}?</h2>
              <p className="text-gray-700 leading-relaxed">
                Compare current network plans, review your recipient details and follow your order through the tracking page. Contact support if you need help with a payment or delivery.
              </p>
            </div>

            {/* FAQs */}
            <div>
              <h2 className="text-2xl font-bold mb-4">Frequently Asked Questions</h2>
              <div className="space-y-4">
                <div className="bg-white p-6 justify-center rounded-xl border border-gray-200">
                  <h3 className="font-semibold text-lg">How to {slug.replace(/-/g, ' ')}?</h3>
                  <p className="text-gray-600 mt-2">Choose a current plan, confirm the recipient and complete payment. You can check out as a guest or manage purchases from your account.</p>
                </div>
                <div className="bg-white p-6 justify-center rounded-xl border border-gray-200">
                  <h3 className="font-semibold text-lg">Is the delivery instant?</h3>
                  <p className="text-gray-600 mt-2">Delivery depends on the selected plan, payment confirmation and network availability. Review current details before purchasing and use your tracking link for updates.</p>
                </div>
              </div>
            </div>

            {/* INTERNAL LINKING / SILO */}
            <div className="bg-blue-50 border border-blue-100 p-6 rounded-2xl">
              <h3 className="font-semibold text-blue-900 mb-4">Quick Links to Related Services</h3>
              <ul className="grid grid-cols-1 md:grid-cols-2 gap-3 text-blue-700">
                <li><a href="/cheap-airteltigo-data-ghana" className="hover:underline">AT data bundles</a></li>
                <li><a href="/cheap-telecel-bundles-ghana" className="hover:underline">Telecel data bundles</a></li>
                <li><a href="/ecg-payment-ghana" className="hover:underline">pay your bills online</a></li>
                <li><a href="/buy-verification-numbers-ghana" className="hover:underline">SMS verification services</a></li>
                <li><a href="/data-reseller-ghana" className="hover:underline">Data reseller programme</a></li>
                <li><a href="/cheap-mtn-data-ghana" className="hover:underline">MTN data bundles</a></li>
              </ul>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  )
}
