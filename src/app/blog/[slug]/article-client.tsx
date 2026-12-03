"use client"

import { useEffect, useState } from "react";
import DOMPurify from "dompurify";
import { PublicDataState } from "@/components/public-data-state";
import { Footer } from "@/components/footer"
import { Header } from "@/components/header"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { ArrowLeft,Calendar,User } from "lucide-react"
import Link from "next/link"
import { notFound,useParams } from "next/navigation"
import { ArticleSchema } from "./schema"

import { legacyPosts as posts } from "@/lib/seo/legacy-posts";

export default function BlogPostClient({ initialPost }: { initialPost?: typeof posts[number] }) {
  const params = useParams()
  const slug = params.slug as string

  const fallback = posts.find(p => p.slug === slug);
  const [published, setPublished] = useState<typeof posts[number] | null>(initialPost || null);
  const [loading, setLoading] = useState(!fallback && !initialPost);
  const [missing, setMissing] = useState(false);
  const [loadError, setLoadError] = useState(false);
  useEffect(() => {
    if (initialPost) return;
    const controller = new AbortController();
    setPublished(null); setLoading(!fallback); setMissing(false); setLoadError(false);
    const load = async () => {
      try {
        const response = await fetch(`/api/content/posts/${encodeURIComponent(slug)}`, { signal: controller.signal });
        const data = await response.json();
        if (response.status === 404) { if (!fallback) setMissing(true); return; }
        if (!response.ok || !data.success || !data.post) throw new Error("Article unavailable");
        const record = data.post;
        const content = DOMPurify.sanitize(String(record.content || ""), { USE_PROFILES: { html: true }, FORBID_TAGS: ["style","iframe","form","input","button"], FORBID_ATTR: ["style"], ALLOW_DATA_ATTR: false });
        const date = new Date(record.published_at);
        setPublished({ slug: record.slug, title: record.title, excerpt: record.excerpt || "", content, author: record.author || "Topchart", category: record.category_name || "Topchart journal", date: Number.isFinite(date.getTime()) ? date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "", readTime: Math.max(1,Math.ceil(content.replace(/<[^>]*>/g," ").trim().split(/\s+/).length/200)) + " min read" });
      } catch { if (!controller.signal.aborted && !fallback) setLoadError(true); }
      finally { if (!controller.signal.aborted) setLoading(false); }
    };
    void load();
    return () => controller.abort();
  }, [slug, fallback, initialPost]);
  const post = published || fallback;
  if (missing && !post) notFound();
  if (loading && !post) return <><Header /><main className="article-loading"><p role="status">Loading article…</p></main><Footer /></>;
  if (loadError || !post) return <><Header /><main className="article-loading"><PublicDataState title="This article couldn’t load" /></main><Footer /></>;
  const shareUrl = encodeURIComponent(`https://topchart.store/blog/${encodeURIComponent(slug)}`);

  return (
    <div className="flex min-h-screen flex-col bg-[color:var(--marketing-cream)] selection:bg-[color:var(--marketing-accent)]/15">
      <ArticleSchema title={post.title} description={post.excerpt} slug={post.slug} datePublished={Number.isFinite(new Date(post.date).getTime()) ? new Date(post.date).toISOString() : undefined} />
      <Header />

      <main className="flex-1 pb-12 pt-[calc(72px+1.5rem)]">
        <div className="container mx-auto px-4 max-w-3xl">
          {/* Back Link */}
          <Link
            href="/blog"
            className="mb-8 inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-[color:var(--marketing-accent)]"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Blog
          </Link>

          {/* Article Header */}
          <div className="mb-8">
            <div className="flex items-center gap-3 mb-4">
              <span className="px-3 py-1 rounded-full bg-primary/10 text-primary text-xs font-bold uppercase tracking-wider">
                {post.category}
              </span>
              <span className="text-xs text-muted-foreground">{post.readTime}</span>
            </div>

            <h1 className="text-3xl md:text-4xl font-extrabold tracking-tight mb-4">
              {post.title}
            </h1>

            <div className="flex items-center gap-4 text-sm text-muted-foreground">
              <div className="flex items-center gap-2">
                <User className="h-4 w-4" />
                <span>{post.author}</span>
              </div>
              <div className="flex items-center gap-2">
                <Calendar className="h-4 w-4" />
                <span>{post.date}</span>
              </div>
            </div>
          </div>

          {/* Article Content */}
          <Card className="border-border/50">
            <CardContent className="p-8 md:p-12">
              <div
                className="prose prose-slate max-w-none dark:prose-invert
                  prose-headings:font-bold prose-headings:tracking-tight
                  prose-h3:text-xl prose-h3:mt-8 prose-h3:mb-4
                  prose-p:text-muted-foreground prose-p:leading-relaxed prose-p:mb-4
                  prose-ul:my-6 prose-ul:space-y-2 prose-ul:text-muted-foreground
                  prose-ol:my-6 prose-ol:space-y-2 prose-ol:text-muted-foreground
                  prose-li:marker:text-primary"
                dangerouslySetInnerHTML={{ __html: post.content }}
              />
            </CardContent>
          </Card>

          {/* Share Section */}
          <div className="mt-12 pt-8 border-t">
            <p className="text-sm font-medium text-muted-foreground mb-4">Share this article</p>
            <div className="flex gap-3">
              <Button asChild variant="outline" size="sm" className="gap-2"><a href={`https://twitter.com/intent/tweet?url=${shareUrl}&text=${encodeURIComponent(post.title)}`} target="_blank" rel="noopener noreferrer">
                <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                </svg>
                Share on X
              </a></Button>
              <Button asChild variant="outline" size="sm" className="gap-2"><a href={`https://www.linkedin.com/sharing/share-offsite/?url=${shareUrl}`} target="_blank" rel="noopener noreferrer">
                <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/>
                </svg>
                Share on LinkedIn
              </a></Button>
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  )
}
