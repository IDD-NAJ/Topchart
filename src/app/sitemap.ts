import type { MetadataRoute } from 'next'

import { serviceLandingSlugs } from '@/lib/seo/service-landings'


export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = 'https://topchart.store'

  // Standard Routes
  const staticRoutes: MetadataRoute.Sitemap = [
    { url: baseUrl, changeFrequency: 'weekly', priority: 1 },
    { url: `${baseUrl}/about`, changeFrequency: 'monthly', priority: 0.8 },
    { url: `${baseUrl}/faq`, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${baseUrl}/blog`, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${baseUrl}/press`, changeFrequency: 'monthly', priority: 0.6 },
    { url: `${baseUrl}/careers`, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${baseUrl}/privacy`, lastModified: new Date('2026-01-18'), changeFrequency: 'yearly', priority: 0.4 },
    { url: `${baseUrl}/terms`, lastModified: new Date('2026-01-18'), changeFrequency: 'yearly', priority: 0.4 },
  ]

  // Programmatic Routes Generation
  const programmaticRoutes: MetadataRoute.Sitemap = []
  
  for (const keyword of serviceLandingSlugs) {
    programmaticRoutes.push({
      url: `${baseUrl}/${keyword}`,
      changeFrequency: 'weekly',
      priority: 0.9,
    })

  }

  // Cap sitemap output if > 50k normally, here we return combined array safely (Next.js handles up to 50k in one JSON file)
  return [...staticRoutes, ...programmaticRoutes]
}
