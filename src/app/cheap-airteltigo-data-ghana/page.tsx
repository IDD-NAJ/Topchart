import { pageMetadata } from "@/lib/seo/site";
import { ServicePageFrame, ServiceHero } from "@/components/service-page-frame";
import { Smartphone,} from 'lucide-react'
import Link from 'next/link'

export const metadata = pageMetadata({"title":"AT data bundles in Ghana","description":"Explore AT (AirtelTigo) data bundles in Ghana. Compare current plans and prices before ordering with Topchart.","path":"/cheap-airteltigo-data-ghana"});

export default function AirtelTigoDataLandingPage() {
  return (
    <ServicePageFrame>
      <ServiceHero title="AirtelTigo data bundles." description="Find available AirtelTigo plans, compare the current details, and choose a bundle that fits your day." category="DATA BUNDLES IN GHANA" href="/dashboard/data" kind="data" network="AirtelTigo" />

      <section className="border-b border-neutral-200/40 px-4 py-20 sm:px-6">
        <div className="mx-auto max-w-[1200px]">
          <h2 className="text-center text-3xl font-bold text-neutral-900 sm:text-4xl">
            AirtelTigo Data Bundle Plans
          </h2>
          <div className="mt-12 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { size: '50MB', price: 'GHS 1', validity: '1 Day', type: 'Daily' },
              { size: '200MB', price: 'GHS 2', validity: '1 Day', type: 'Daily' },
              { size: '500MB', price: 'GHS 5', validity: '7 Days', type: 'Weekly' },
              { size: '1.5GB', price: 'GHS 10', validity: '7 Days', type: 'Weekly' },
              { size: '3GB', price: 'GHS 25', validity: '30 Days', type: 'Monthly' },
              { size: '5GB', price: 'GHS 40', validity: '30 Days', type: 'Monthly' },
              { size: '10GB', price: 'GHS 65', validity: '30 Days', type: 'Monthly' },
              { size: '20GB', price: 'GHS 110', validity: '30 Days', type: 'Mega' },
            ].map((plan, i) => (
              <div key={i} className="rounded-2xl border-2 border-[#0066CC]/20 bg-white p-6 text-center shadow-sm hover:shadow-md transition-shadow">
                <div className="mb-2 inline-block rounded-full bg-[#0066CC]/20 px-3 py-1 text-xs font-semibold text-[#124E92]">
                  {plan.type}
                </div>
                <h3 className="text-3xl font-bold text-neutral-900">{plan.size}</h3>
                <p className="mt-2 text-neutral-600">{plan.validity}</p>
                <p className="mt-4 text-2xl font-bold text-primary">{plan.price}</p>
                <Link
                  href="/dashboard/data"
                  className="mt-6 block w-full rounded-lg bg-[#0066CC] px-4 py-2 text-center font-semibold text-white transition-colors hover:bg-[#0066CC]/90"
                >
                  Buy Now
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="px-4 py-20 sm:px-6 bg-[#0066CC]">
        <div className="mx-auto max-w-[800px] text-center">
          <h2 className="text-3xl font-bold text-white sm:text-4xl">
            Ready to Buy Cheap AirtelTigo Data?
          </h2>
          <Link
            href="/dashboard/data"
            className="mt-8 inline-flex items-center justify-center rounded-lg bg-white px-8 py-4 font-semibold text-[#124E92] transition-colors hover:bg-neutral-100"
          >
            Buy AirtelTigo Data Now
            <Smartphone className="ml-2 h-5 w-5" />
          </Link>
        </div>
      </section>
    </ServicePageFrame>
  )
}
