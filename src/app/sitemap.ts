import type { MetadataRoute } from "next";
import { SITE_URL, indexingEnabled } from "@/lib/seo/site";
import { publicPages } from "@/lib/seo/public-pages";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  if (!indexingEnabled()) return [];
  const pages: MetadataRoute.Sitemap = publicPages.map(([path]) => ({ url: new URL(path, SITE_URL).href, changeFrequency: path === "/blog" ? "weekly" : "monthly", priority: path === "/" ? 1 : path.includes("data") ? 0.8 : 0.5 }));
  if (process.env.DATABASE_URL || process.env.NEON_DATABASE_URL || process.env.NETLIFY_DATABASE_URL) {
    try {
      const { sql } = await import("@/lib/db");
      const posts = await sql`SELECT slug, updated_at, published_at FROM posts WHERE is_published = TRUE AND published_at <= NOW() ORDER BY published_at DESC LIMIT 5000`;
      for (const post of posts) {
        if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(String(post.slug))) continue;
        const modified = new Date(String(post.updated_at || post.published_at));
        pages.push({ url: `${SITE_URL}/blog/${post.slug}`, ...(Number.isFinite(modified.getTime()) ? { lastModified: modified } : {}), changeFrequency: "monthly", priority: 0.6 });
      }
    } catch { return pages; }
  }
  return pages;
}
