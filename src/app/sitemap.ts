import type { MetadataRoute } from "next";
import { localizePublicPathname } from "@/lib/i18n/localized-paths";
import { resolvePublicSiteUrl } from "@/lib/seo/site-url";
import { listSitemapFixtures } from "@/modules/ai/service/public-ai-service";
import { listActiveCountryLandingPages } from "@/modules/offers/public-country-pages";
import { listBookmakers, listOffers } from "@/modules/offers/public-service";

export const revalidate = 300;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = resolvePublicSiteUrl();
  const staticRoutes = [
    "/",
    "/offres",
    "/bookmakers",
    "/codes-promo",
    "/pronostics",
    "/pronostics/historique",
    "/communaute",
    "/comparateur",
    "/methodologie",
    "/affiliation",
    "/jeu-responsable",
    "/confidentialite",
    "/mentions-legales",
  ];

  const entries: MetadataRoute.Sitemap = [];
  for (const path of staticRoutes) {
    const frPath = localizePublicPathname(path, "fr");
    const enPath = localizePublicPathname(path, "en");
    for (const locale of ["fr", "en"] as const) {
      const locPath = locale === "fr" ? frPath : enPath;
      entries.push({
        url: `${baseUrl}/${locale}${locPath}`,
        changeFrequency:
          path === "/" || path === "/offres" || path === "/pronostics" ? "daily" : "weekly",
        priority: path === "/" ? 1 : path === "/offres" || path === "/pronostics" ? 0.9 : 0.7,
        alternates: {
          languages: {
            fr: `${baseUrl}/fr${frPath}`,
            en: `${baseUrl}/en${enPath}`,
          },
        },
      });
    }
  }

  try {
    const [{ offers }, { bookmakers }, fixtureEntries, countryEntries] = await Promise.all([
      listOffers({ countryCode: "GLOBAL", locale: "fr" }),
      listBookmakers("GLOBAL"),
      listSitemapFixtures(),
      listActiveCountryLandingPages(),
    ]);

    for (const offer of offers) {
      const basePath = `/offres/${offer.offerSlug}`;
      const frPath = localizePublicPathname(basePath, "fr");
      const enPath = localizePublicPathname(basePath, "en");
      for (const locale of ["fr", "en"] as const) {
        const locPath = locale === "fr" ? frPath : enPath;
        entries.push({
          url: `${baseUrl}/${locale}${locPath}`,
          lastModified: new Date(offer.updatedAtIso),
          changeFrequency: "daily",
          priority: 0.85,
          alternates: {
            languages: {
              fr: `${baseUrl}/fr${frPath}`,
              en: `${baseUrl}/en${enPath}`,
            },
          },
        });
      }
    }

    for (const bm of bookmakers) {
      const path = `/bookmakers/${bm.slug}`;
      for (const locale of ["fr", "en"] as const) {
        entries.push({
          url: `${baseUrl}/${locale}${path}`,
          changeFrequency: "weekly",
          priority: 0.8,
          alternates: {
            languages: {
              fr: `${baseUrl}/fr${path}`,
              en: `${baseUrl}/en${path}`,
            },
          },
        });
      }
    }

    for (const fix of fixtureEntries) {
      const basePath = `/pronostics/${fix.slug}`;
      const frPath = localizePublicPathname(basePath, "fr");
      const enPath = localizePublicPathname(basePath, "en");
      for (const locale of ["fr", "en"] as const) {
        const locPath = locale === "fr" ? frPath : enPath;
        entries.push({
          url: `${baseUrl}/${locale}${locPath}`,
          lastModified: fix.updatedAt,
          changeFrequency: "daily",
          priority: 0.75,
          alternates: {
            languages: {
              fr: `${baseUrl}/fr${frPath}`,
              en: `${baseUrl}/en${enPath}`,
            },
          },
        });
      }
    }

    for (const country of countryEntries) {
      const basePath = `/pays/${country.slug}`;
      const frPath = localizePublicPathname(basePath, "fr");
      const enPath = localizePublicPathname(basePath, "en");
      for (const locale of ["fr", "en"] as const) {
        const locPath = locale === "fr" ? frPath : enPath;
        entries.push({
          url: `${baseUrl}/${locale}${locPath}`,
          changeFrequency: "weekly",
          priority: 0.75,
          alternates: {
            languages: {
              fr: `${baseUrl}/fr${frPath}`,
              en: `${baseUrl}/en${enPath}`,
            },
          },
        });
      }
    }
  } catch {
    // Graceful fallback during build-time or disconnected preview builds
  }

  return entries;
}
