import { pageMetadata } from "@/lib/seo/site";
import { ServicePageFrame, ServiceHero } from "@/components/service-page-frame";
import { Smartphone,} from 'lucide-react'
import Link from 'next/link'

export const metadata = pageMetadata({"title":"Telecel data bundles in Ghana","description":"Explore Telecel data bundles in Ghana. Review current plans, pricing and delivery details with Topchart.","path":"/cheap-telecel-bundles-ghana"});

export default function TelecelDataLandingPage() {
  return (
    <ServicePageFrame>
      <ServiceHero title="Telecel data bundles." description="Find available Telecel plans, compare the current details, and choose a bundle that fits your day." category="DATA BUNDLES IN GHANA" href="/dashboard/data" kind="data" network="Telecel" />

      <section className="border-b border-neutral-200/40 px-4 py-20 sm:px-6">
        <div className="mx-auto max-w-[1200px]">
          <h2 className="text-center text-3xl font-bold text-neutral-900 sm:text-4xl">
            Telecel Data Bundle Plans
          </h2>
          <div className="mt-12 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { size: '50MB', price: 'GHS 1', validity: '1 Day', type: 'Daily' },
              { size: '150MB', price: 'GHS 2', validity: '1 Day', type: 'Daily' },
              { size: '500MB', price: 'GHS 5', validity: '7 Days', type: 'Weekly' },
              { size: '1GB', price: 'GHS 9', validity: '7 Days', type: 'Weekly' },
              { size: '2GB', price: 'GHS 18', validity: '30 Days', type: 'Monthly' },
              { size: '5GB', price: 'GHS 40', validity: '30 Days', type: 'Monthly' },
              { size: '10GB', price: 'GHS 70', validity: '30 Days', type: 'Monthly' },
              { size: '20GB', price: 'GHS 120', validity: '30 Days', type: 'Mega' },
            ].map((plan, i) => (
              <div key={i} className="rounded-2xl border-2 border-[#E60000]/20 bg-white p-6 text-center shadow-sm hover:shadow-md transition-shadow">
                <div className="mb-2 inline-block rounded-full bg-[#E60000]/20 px-3 py-1 text-xs font-semibold text-[#A31624]">
                  {plan.type}
                </div>
                <h3 className="text-3xl font-bold text-neutral-900">{plan.size}</h3>
                <p className="mt-2 text-neutral-600">{plan.validity}</p>
                <p className="mt-4 text-2xl font-bold text-primary">{plan.price}</p>
                <Link
                  href="/dashboard/data"
                  className="mt-6 block w-full rounded-lg bg-[#E60000] px-4 py-2 text-center font-semibold text-white transition-colors hover:bg-[#E60000]/90"
                >
                  Buy Now
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="px-4 py-20 sm:px-6 bg-[#E60000]">
        <div className="mx-auto max-w-[800px] text-center">
          <h2 className="text-3xl font-bold text-white sm:text-4xl">
            Ready to Buy Cheap Telecel Data?
          </h2>
          <Link
            href="/dashboard/data"
            className="mt-8 inline-flex items-center justify-center rounded-lg bg-white px-8 py-4 font-semibold text-[#A31624] transition-colors hover:bg-neutral-100"
          >
            Buy Telecel Data Now
            <Smartphone className="ml-2 h-5 w-5" />
          </Link>
        </div>
      </section>
    </ServicePageFrame>
  )
}
