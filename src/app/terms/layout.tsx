import { pageMetadata } from "@/lib/seo/site";

export const metadata = pageMetadata({"title":"Terms of service","description":"Read the terms for using Topchart accounts, purchasing digital services, payments and support.","path":"/terms"});

export default function TermsLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
