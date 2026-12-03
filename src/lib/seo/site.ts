import type { Metadata } from "next";

export const SITE_URL = "https://topchart.store";
export const SITE_NAME = "Topchart";
export const DEFAULT_DESCRIPTION = "Buy MTN, Telecel and AT data bundles in Ghana. Explore bill payments and digital essentials, compare current plans and track your orders with Topchart.";

export function indexingEnabled() {
  const deployment = process.env.NEXT_PUBLIC_APP_URL;
  let productionHost: boolean;
  try { productionHost = ["topchart.store", "www.topchart.store"].includes(new URL(deployment || SITE_URL).hostname); } catch { return false; }
  return process.env.NODE_ENV === "production" && process.env.SEO_INDEXING_ENABLED === "true" && productionHost;
}

export function robotsMetadata(indexable = true): Metadata["robots"] {
  const index = indexable && indexingEnabled();
  return { index, follow: indexable, googleBot: { index, follow: indexable, "max-image-preview": "large", "max-snippet": -1, "max-video-preview": -1 } };
}

export function pageMetadata({ title, description, path, image = "/opengraph-image", indexable = true, type = "website" }: { title: string; description: string; path: string; image?: string; indexable?: boolean; type?: "website" | "article" }): Metadata {
  const url = new URL(path, SITE_URL).href;
  const brandedTitle = `${title} | Topchart Ghana`;
  return {
    title: { absolute: brandedTitle }, description,
    alternates: { canonical: url }, robots: robotsMetadata(indexable),
    openGraph: { title: brandedTitle, description, url, siteName: SITE_NAME, locale: "en_GH", type, images: [{ url: image, width: 1200, height: 630, alt: title }] },
    twitter: { card: "summary_large_image", title: brandedTitle, description, images: [image] },
  };
}

export function serializeJsonLd(data: unknown) {
  return JSON.stringify(data).replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/&/g, "\\u0026").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
}

export const organizationGraph = {
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "Organization", "@id": `${SITE_URL}/#organization`, name: SITE_NAME, url: SITE_URL, logo: `${SITE_URL}/logo.svg`, email: "support@topchart.store", areaServed: { "@type": "Country", name: "Ghana" } },
    { "@type": "WebSite", "@id": `${SITE_URL}/#website`, name: SITE_NAME, url: SITE_URL, inLanguage: "en-GH", publisher: { "@id": `${SITE_URL}/#organization` } },
  ],
};
