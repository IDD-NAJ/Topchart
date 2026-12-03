import { pageMetadata } from "@/lib/seo/site";

export const metadata = pageMetadata({"title":"Careers","description":"Explore opportunities to work with Topchart and help build digital services for customers in Ghana.","path":"/careers"});

export default function CareersLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
