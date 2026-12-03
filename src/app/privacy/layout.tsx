import { pageMetadata } from "@/lib/seo/site";

export const metadata = pageMetadata({"title":"Privacy policy","description":"Learn how Topchart handles personal information, account data, privacy requests and your data rights.","path":"/privacy"});

export default function PrivacyLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
