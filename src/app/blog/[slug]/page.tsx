import { cache } from "react";
import { notFound } from "next/navigation";
import { pageMetadata } from "@/lib/seo/site";
import { sanitizeArticle } from "@/lib/seo/article";
import { legacyPosts } from "@/lib/seo/legacy-posts";
import BlogPostClient from "./article-client";

type Props = { params: Promise<{ slug: string }> };
export const dynamic = "force-dynamic";

const loadArticle = cache(async (slug: string) => {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 180) return null;
  if (process.env.DATABASE_URL || process.env.NEON_DATABASE_URL || process.env.NETLIFY_DATABASE_URL) {
    try {
      const { sql } = await import("@/lib/db");
      const records = await sql`SELECT p.slug,p.title,p.excerpt,p.content,p.author,p.published_at,c.name AS category_name FROM posts p LEFT JOIN blog_categories c ON c.id = p.category_id WHERE p.slug = ${slug} AND p.is_published = TRUE AND p.published_at <= NOW() LIMIT 1`;
      if (records[0]) {
        const record = records[0];
        const content = sanitizeArticle(String(record.content || ""));
        const published = new Date(String(record.published_at));
        return { slug, title: String(record.title), excerpt: String(record.excerpt || ""), content, author: String(record.author || "Topchart"), category: String(record.category_name || "Topchart journal"), date: Number.isFinite(published.getTime()) ? published.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }) : "", readTime: `${Math.max(1, Math.ceil(content.replace(/<[^>]*>/g, " ").trim().split(/\s+/).length / 200))} min read` };
      }
    } catch {
      const fallback = legacyPosts.find(post => post.slug === slug);
      if (fallback) return fallback;
      throw new Error("Published article storage is temporarily unavailable");
    }
  }
  return legacyPosts.find(post => post.slug === slug) || null;
});

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const article = await loadArticle(slug);
  if (!article) return pageMetadata({ title: "Article not found", description: "This article is unavailable.", path: `/blog/${slug}`, indexable: false });
  return pageMetadata({ title: article.title, description: article.excerpt, path: `/blog/${slug}`, type: "article" });
}

export default async function BlogPostPage({ params }: Props) {
  const { slug } = await params;
  const article = await loadArticle(slug);
  if (!article) notFound();
  return <BlogPostClient initialPost={article} />;
}
