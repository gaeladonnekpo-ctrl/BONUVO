import "server-only";

import { getCatalogMeta } from "@/modules/offers/public-service";
import { listPublicOffersRepo } from "@/modules/offers/public-offers-repo";
import { listPublicBookmakersRepo } from "@/modules/offers/public-bookmakers-repo";
import type {
  PublicBookmakerListItem,
  PublicCatalogMeta,
  PublicCountrySummary,
  PublicOfferListItem,
} from "@/modules/offers/public-types";

export function buildCountrySlug(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function buildCountrySlugVariants(country: PublicCountrySummary): string[] {
  const variants = new Set<string>();
  variants.add(buildCountrySlug(country.nameFr));
  variants.add(buildCountrySlug(country.nameEn));
  variants.add(
    country.nameFr
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, ""),
  );
  return Array.from(variants).filter(Boolean);
}

export interface ActiveCountryLandingEntry {
  readonly code: string;
  readonly slug: string;
  readonly nameFr: string;
  readonly nameEn: string;
  readonly currencyCode: string;
}

export async function listActiveCountryLandingPages(): Promise<ActiveCountryLandingEntry[]> {
  const meta = await getCatalogMeta("GLOBAL");
  const candidates = meta.activeCountries.filter((c) => c.code !== "GLOBAL");

  const checked = await Promise.all(
    candidates.map(async (country) => {
      const { offers } = await listPublicOffersRepo({ countryCode: country.code, locale: "fr" });
      if (offers.length === 0) return null;
      return {
        code: country.code,
        slug: buildCountrySlug(country.nameFr || country.nameEn || country.code),
        nameFr: country.nameFr,
        nameEn: country.nameEn,
        currencyCode: country.currencyCode,
      } satisfies ActiveCountryLandingEntry;
    }),
  );

  return checked.filter((item): item is ActiveCountryLandingEntry => item !== null);
}

export async function getCountryLandingPageData(params: {
  paysSlug: string;
  locale: "fr" | "en";
}): Promise<{
  country: PublicCountrySummary;
  slug: string;
  offers: PublicOfferListItem[];
  bookmakers: PublicBookmakerListItem[];
  meta: PublicCatalogMeta;
} | null> {
  const cleanSlug = params.paysSlug.trim().toLowerCase();
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(cleanSlug)) return null;

  const globalMeta = await getCatalogMeta("GLOBAL");
  const matched = globalMeta.activeCountries.find(
    (c) => c.code !== "GLOBAL" && buildCountrySlugVariants(c).includes(cleanSlug),
  );
  if (!matched) return null;

  const [{ offers, meta }, { bookmakers }] = await Promise.all([
    listPublicOffersRepo({ countryCode: matched.code, locale: params.locale }),
    listPublicBookmakersRepo({ countryCode: matched.code }),
  ]);

  if (offers.length === 0) return null;

  return {
    country: matched,
    slug: buildCountrySlug(matched.nameFr || matched.nameEn || matched.code),
    offers,
    bookmakers,
    meta,
  };
}
