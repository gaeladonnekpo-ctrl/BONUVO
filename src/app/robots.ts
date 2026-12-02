import type { MetadataRoute } from "next";
import { resolvePublicSiteUrl } from "@/lib/seo/site-url";

export default function robots(): MetadataRoute.Robots {
  const baseUrl = resolvePublicSiteUrl();
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/fr/", "/en/"],
        disallow: ["/fr/admin/", "/en/admin/", "/fr/compte/", "/en/compte/", "/api/", "/go/"],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
