import { pageMetadata } from "@/lib/seo/site";

export const metadata = pageMetadata({"title":"About Topchart","description":"Meet Topchart, a digital services platform connecting customers in Ghana with data bundles, bill payments and everyday essentials.","path":"/about"});

export default function AboutLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
