import { pageMetadata } from "@/lib/seo/site";

export const metadata = pageMetadata({"title":"Guides & updates","description":"Read Topchart guides, account security advice and updates on digital services in Ghana.","path":"/blog"});

export default function BlogLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
