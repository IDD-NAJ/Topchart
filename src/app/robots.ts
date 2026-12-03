import type { MetadataRoute } from "next";
import { SITE_URL, indexingEnabled } from "@/lib/seo/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: indexingEnabled() ? { userAgent: "*", allow: "/", disallow: ["/api/", "/admin", "/dashboard", "/auth/", "/login", "/register", "/forgot-password", "/reset-password", "/checkout", "/track", "/receipt/", "/reseller/"] } : { userAgent: "*", disallow: "/" },
    ...(indexingEnabled() ? { sitemap: `${SITE_URL}/sitemap.xml`, host: SITE_URL } : {}),
  };
}
