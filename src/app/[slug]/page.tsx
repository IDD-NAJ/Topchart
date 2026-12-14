import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound, permanentRedirect } from 'next/navigation'
import { Header } from '@/components/header'
import { Footer } from '@/components/footer'
import { JsonLd } from '@/components/seo/json-ld'
import { serviceLandingPages, serviceLandingSlugs, isServiceLandingSlug } from '@/lib/seo/service-landings'

type Props = { params: Promise<{ slug: string }> }

export function generateStaticParams() {
  return serviceLandingSlugs.map(slug => ({ slug }))
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  if (!isServiceLandingSlug(slug)) return { robots: { index: false, follow: false } }
  const service = serviceLandingPages[slug]
  return {
    title: service.title,
    description: service.description,
    alternates: { canonical: '/' + slug },
    openGraph: { title: service.title, description: service.description, url: 'https://topchart.store/' + slug },
  }
}

export default async function ProgrammaticPage({ params }: Props) {
  const { slug } = await params
  if (!isServiceLandingSlug(slug)) {
    const original = slug.replace(/^(instant|cheap|fast|secure)-/, '')
    if (isServiceLandingSlug(original)) permanentRedirect('/' + original)
    notFound()
  }
  const service = serviceLandingPages[slug]
  const related = serviceLandingSlugs.filter(key => key !== slug && serviceLandingPages[key].href === service.href).slice(0, 3)
  return (
    <div className="min-h-screen flex flex-col bg-white text-slate-900">
      <a href="#service-content" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[100] focus:bg-white focus:p-3">Skip to content</a>
      <Header />
      <JsonLd data={{ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://topchart.store' },
        { '@type': 'ListItem', position: 2, name: service.title, item: 'https://topchart.store/' + slug },
      ] }} />
      <JsonLd data={{ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: [
        { '@type': 'Question', name: service.question, acceptedAnswer: { '@type': 'Answer', text: service.answer } },
      ] }} />
      <main id="service-content" tabIndex={-1} className="flex-1 pt-[72px]">
        <section className="bg-[#0d1627] text-white px-5 py-16 md:py-24">
          <div className="mx-auto max-w-4xl">
            <nav aria-label="Breadcrumb" className="mb-8 text-sm text-slate-300"><Link href="/" className="underline underline-offset-4">Home</Link> <span aria-hidden="true"> / </span> <span aria-current="page">{service.title}</span></nav>
            <p className="mb-3 text-sm font-semibold uppercase tracking-wider text-slate-300">Topchart digital services</p>
            <h1 className="max-w-3xl text-balance text-3xl font-bold leading-tight sm:text-5xl">{service.title}</h1>
            <p className="mt-5 max-w-2xl text-lg leading-relaxed text-slate-200">{service.description}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href={service.href} className="inline-flex min-h-12 items-center rounded-lg bg-[#F38F20] px-6 py-3 font-semibold text-[#1C252C] hover:bg-[#ffb45a]">View available options</Link>
              <Link href="/faq" className="inline-flex min-h-12 items-center rounded-lg border border-slate-400 px-6 py-3 font-semibold text-white hover:bg-white/10">Get help</Link>
            </div>
          </div>
        </section>
        <section className="mx-auto grid max-w-4xl gap-6 px-5 py-12 md:grid-cols-2 md:py-16">
          <div className="rounded-2xl border border-slate-200 p-6">
            <h2 className="text-xl font-bold">Before placing an order</h2>
            <p className="mt-3 leading-relaxed text-slate-700">{service.guide}</p>
          </div>
          <div className="rounded-2xl border border-slate-200 p-6">
            <h2 className="text-xl font-bold">How to get started</h2>
            <ol className="mt-3 list-decimal space-y-2 pl-5 leading-relaxed text-slate-700">
              <li>Sign in or create an account.</li><li>Review available products, prices and terms.</li><li>Confirm the details before submitting payment.</li><li>Track the transaction from your dashboard.</li>
            </ol>
          </div>
          <div className="rounded-2xl border border-slate-200 p-6 md:col-span-2">
            <h2 className="text-xl font-bold">Frequently asked question</h2>
            <h3 className="mt-4 text-base font-semibold">{service.question}</h3>
            <p className="mt-2 leading-relaxed text-slate-700">{service.answer}</p>
            <p className="mt-4 text-sm text-slate-600">Availability and prices may change. Review the current terms before you place an order.</p>
          </div>
          {related.length > 0 && <div className="md:col-span-2"><h2 className="text-xl font-bold">Related services</h2><ul className="mt-3 space-y-2">{related.map(key => <li key={key}><Link href={'/' + key} className="text-slate-800 underline underline-offset-4">{serviceLandingPages[key].title}</Link></li>)}</ul></div>}
        </section>
      </main>
      <Footer />
    </div>
  )
}
