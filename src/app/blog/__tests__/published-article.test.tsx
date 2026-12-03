import { render, screen } from "@testing-library/react";
import BlogPostPage from "@/app/blog/[slug]/article-client";
jest.mock("next/navigation", () => ({ useParams: () => ({ slug: "cms-published-guide" }), notFound: jest.fn() }));
jest.mock("@/components/header", () => ({ Header: () => <header>Topchart</header> }));
jest.mock("@/components/footer", () => ({ Footer: () => <footer>Topchart</footer> }));
jest.mock("@/app/blog/[slug]/schema", () => ({ ArticleSchema: () => null }));
test("published CMS articles load beyond the legacy slugs and strip executable HTML", async () => {
  global.fetch = jest.fn().mockResolvedValue({ ok: true, status: 200, json: async () => ({ success: true, post: { slug: "cms-published-guide", title: "A published guide", excerpt: "Account guidance", author: "Topchart", published_at: "2026-01-15T00:00:00Z", content: '<p onclick="window.articleUnsafe=true">Useful guidance</p><script>window.articleUnsafe=true</script><a href="javascript:alert(1)">Untrusted destination</a>' } }) });
  render(<BlogPostPage />);
  expect(await screen.findByRole("heading", { level: 1, name: "A published guide" })).toBeInTheDocument();
  expect(screen.getByText("Useful guidance")).toBeInTheDocument();
  const article = document.querySelector(".prose")!;
  expect(article.innerHTML).not.toMatch(/onclick|<script|javascript:/i);
  expect(screen.getByRole("link", { name: "Share on X" })).toHaveAttribute("href", expect.stringContaining("twitter.com/intent/tweet"));
  expect(screen.getByRole("link", { name: "Share on LinkedIn" })).toHaveAttribute("href", expect.stringContaining("linkedin.com/sharing/share-offsite"));
});
