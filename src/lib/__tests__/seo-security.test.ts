import { serializeJsonLd, pageMetadata, robotsMetadata, indexingEnabled, organizationGraph } from "@/lib/seo/site";
import { sanitizeArticle } from "@/lib/seo/article";
import { publicPages } from "@/lib/seo/public-pages";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";

const original = { ...process.env };
afterEach(() => { process.env = { ...original }; });

function production() {
  Object.assign(process.env, { NODE_ENV: "production", SEO_INDEXING_ENABLED: "true", NEXT_PUBLIC_APP_URL: "https://topchart.store" });
}

test("JSON-LD is valid JSON and cannot break out of its script element", () => {
  const payload = { title: '</script><script>alert("xss")</script>&\u2028\u2029' };
  const serialized = serializeJsonLd(payload);
  expect(serialized).not.toMatch(/[<>&\u2028\u2029]/);
  expect(JSON.parse(serialized)).toEqual(payload);
});

test("CMS article HTML is safe to render on the server", () => {
  const html = sanitizeArticle('<p onclick="alert(1)">Safe <strong>text</strong></p><script>alert(1)</script><a href="javascript:alert(1)">bad</a><img src="data:image/svg+xml,x" onerror="alert(1)"><iframe src="https://evil.test"></iframe>');
  expect(html).toContain("<strong>text</strong>");
  expect(html).not.toMatch(/onclick|onerror|javascript:|data:|<script|<iframe/);
});

test("previews are never indexable even when the production switch is on", async () => {
  production();
  process.env.NEXT_PUBLIC_APP_URL = "https://example--3000--preview.chatgpt.site";
  expect(indexingEnabled()).toBe(false);
  expect(robotsMetadata()).toMatchObject({ index: false });
  expect(robots().rules).toEqual({ userAgent: "*", disallow: "/" });
  expect(await sitemap()).toEqual([]);
});

test("production indexing is opt-in and private metadata stays noindex", () => {
  production();
  expect(indexingEnabled()).toBe(true);
  expect(robotsMetadata(false)).toMatchObject({ index: false, follow: false });
  delete process.env.SEO_INDEXING_ENABLED;
  expect(indexingEnabled()).toBe(false);
});

test("every catalog page has a unique canonical and consistent social metadata", async () => {
  production();
  delete process.env.DATABASE_URL;
  delete process.env.NEON_DATABASE_URL;
  delete process.env.NETLIFY_DATABASE_URL;
  const map = await sitemap();
  expect(new Set(map.map(page => page.url)).size).toBe(publicPages.length);
  expect(map.some(page => /\/(?:dashboard|admin|checkout|track|receipt|login|register)(?:\/|$)/.test(new URL(page.url).pathname))).toBe(false);
  for (const [path, title, description] of publicPages) {
    const metadata = pageMetadata({ path, title, description });
    expect(metadata.alternates?.canonical).toBe(new URL(path, "https://topchart.store").href);
    expect(metadata.openGraph).toMatchObject({ title: `${title} | Topchart Ghana`, description });
    expect(metadata.twitter).toMatchObject({ card: "summary_large_image" });
  }
  expect(JSON.stringify(organizationGraph)).not.toMatch(/SearchAction|LocalBusiness|AggregateOffer|aggregateRating/);
});
