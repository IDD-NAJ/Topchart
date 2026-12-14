import type { MetadataRoute } from 'next'

// The Keyword Matrix from SEO Strategy Part 2
const primaryKeywords = [
  'buy-airtime-online-ghana',
  'instant-airtime-top-up-ghana',
  'cheap-mobile-data-ghana',
  'buy-mtn-data-bundle-online-ghana',
  'vodafone-airtime-recharge-ghana',
  'airtel-tigo-data-bundle-ghana',
  'fast-data-bundle-purchase-ghana',
  'buy-usa-phone-number-online',
  'virtual-phone-number-for-verification',
  'buy-residential-proxies-africa',
  'cheap-rotating-proxies-usa',
  'buy-amazon-gift-card-usa',
  'pay-electricity-bill-online-ghana',
  'dstv-subscription-payment-online-ghana'
]


export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = 'https://topchart.store'

  // Standard Routes
  const staticRoutes: MetadataRoute.Sitemap = [
    { url: baseUrl, changeFrequency: 'weekly', priority: 1 },
    { url: `${baseUrl}/about`, changeFrequency: 'monthly', priority: 0.8 },
    { url: `${baseUrl}/faq`, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${baseUrl}/blog`, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${baseUrl}/careers`, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${baseUrl}/privacy`, lastModified: new Date('2026-01-18'), changeFrequency: 'yearly', priority: 0.4 },
    { url: `${baseUrl}/terms`, lastModified: new Date('2026-01-18'), changeFrequency: 'yearly', priority: 0.4 },
  ]

  // Programmatic Routes Generation
  const programmaticRoutes: MetadataRoute.Sitemap = []
  
  for (const keyword of primaryKeywords) {
    programmaticRoutes.push({
      url: `${baseUrl}/${keyword}`,
      changeFrequency: 'weekly',
      priority: 0.9,
    })

  }

  // Cap sitemap output if > 50k normally, here we return combined array safely (Next.js handles up to 50k in one JSON file)
  return [...staticRoutes, ...programmaticRoutes]
}
