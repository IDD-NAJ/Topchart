import { JsonLd } from "@/components/seo/json-ld"

interface ArticleSchemaProps {
  title?: string
  description?: string
  datePublished?: string
  dateModified?: string
  slug?: string
}

export function ArticleSchema({ title, description, datePublished, dateModified, slug }: ArticleSchemaProps) {
  const articleSchema = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: title || 'Topchart Blog Post',
    description: description || 'Cheap data bundle tips, verification guides and Ghana digital service news.',
    author: {
      '@type': 'Organization',
      name: 'Topchart Ghana',
      url: 'https://topchart.store',
    },
    publisher: {
      '@type': 'Organization',
      name: 'Topchart Ghana',
      url: 'https://topchart.store',
      logo: {
        '@type': 'ImageObject',
        url: 'https://topchart.store/logo.svg',
      },
    },
    datePublished,
    dateModified,
    url: slug ? `https://topchart.store/blog/${slug}` : 'https://topchart.store/blog',
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': slug ? `https://topchart.store/blog/${slug}` : 'https://topchart.store/blog',
    },
  }

  return <JsonLd data={articleSchema} />
}
