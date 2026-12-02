import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/modules/offers/public-service", () => ({
  getCatalogMeta: vi.fn(async () => ({
    countryCode: "GLOBAL",
    currencyCode: "EUR",
    isCountryCovered: true,
    activeCountries: [
      { code: "BJ", nameFr: "Bénin", nameEn: "Benin", currencyCode: "XOF", defaultLocale: "fr" },
      {
        code: "CI",
        nameFr: "Côte d'Ivoire",
        nameEn: "Ivory Coast",
        currencyCode: "XOF",
        defaultLocale: "fr",
      },
      {
        code: "US",
        nameFr: "États-Unis",
        nameEn: "United States",
        currencyCode: "USD",
        defaultLocale: "en",
      },
    ],
    paymentMethods: [],
  })),
}));
vi.mock("@/modules/offers/public-offers-repo", () => ({
  listPublicOffersRepo: vi.fn(async ({ countryCode }: { countryCode: string }) => ({
    offers: countryCode === "BJ" || countryCode === "CI" ? [{ id: "o1" }] : [],
    meta: {
      countryCode,
      currencyCode: "XOF",
      isCountryCovered: countryCode !== "US",
      activeCountries: [],
      paymentMethods: [],
    },
  })),
}));
vi.mock("@/modules/offers/public-bookmakers-repo", () => ({
  listPublicBookmakersRepo: vi.fn(async () => ({
    bookmakers: [],
    meta: {
      countryCode: "BJ",
      currencyCode: "XOF",
      isCountryCovered: true,
      activeCountries: [],
      paymentMethods: [],
    },
  })),
}));

import {
  buildCountrySlug,
  getCountryLandingPageData,
  listActiveCountryLandingPages,
} from "@/modules/offers/public-country-pages";

describe("Lot 7 — Pages pays (/fr/pays/[pays])", () => {
  it("génère des slugs pays sans accents ni apostrophes", () => {
    expect(buildCountrySlug("Bénin")).toBe("benin");
    expect(buildCountrySlug("Côte d'Ivoire")).toBe("cote-divoire");
    expect(buildCountrySlug("Sénégal")).toBe("senegal");
    expect(buildCountrySlug("Cameroun")).toBe("cameroun");
  });

  it("n'inclut que les pays ayant au moins une offre active et exclut ceux sans offre", async () => {
    const pages = await listActiveCountryLandingPages();
    expect(pages.map((p) => p.slug)).toEqual(["benin", "cote-divoire"]);

    const usPage = await getCountryLandingPageData({ paysSlug: "etats-unis", locale: "fr" });
    expect(usPage).toBeNull();

    const ciPage = await getCountryLandingPageData({ paysSlug: "cote-divoire", locale: "fr" });
    expect(ciPage?.country.code).toBe("CI");
  });
});
