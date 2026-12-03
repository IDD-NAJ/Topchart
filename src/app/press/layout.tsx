import { pageMetadata } from "@/lib/seo/site";

export const metadata = pageMetadata({"title":"Press & brand resources","description":"Find Topchart brand resources, company information and contact details for media enquiries.","path":"/press"});

export default function PressLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
