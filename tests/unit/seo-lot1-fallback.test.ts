import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/server/cache/catalog-tags", () => ({
  PUBLIC_CATALOG_CACHE_TAGS: {
    countries: "countries",
    offers: "offers",
    bookmakers: "bookmakers",
    promoCodes: "promoCodes",
  },
  withCatalogCache: <T extends (...args: never[]) => unknown>(fn: T) => fn,
}));

const sampleOffer = {
  id: "00000000-0000-4000-8000-000000000001",
  offerSlug: "welcome-1xbet",
  offerType: "welcome" as const,
  bookmakerId: "00000000-0000-4000-8000-000000000010",
  bookmakerSlug: "1xbet",
  bookmakerName: "1xBet",
  bookmakerShortName: "1X",
  bookmakerLogoUrl: null,
  bonusHeadline: "100% jusqu'à 100 EUR",
  bonusAmountDisplay: "100 EUR",
  bonusAmountNumber: 100,
  bonusPercentage: 100,
  minDepositNumber: 10,
  minOddsNumber: 1.4,
  currencyCode: "EUR",
  ratingScore: 8.5,
  ratingMax: 10,
  badges: ["recommended" as const],
  highlights: ["Dépôt rapide"],
  paymentMethods: ["Visa"],
  paymentMethodSlugs: ["visa"],
  promoCode: "CODE1X",
  promoCodeId: "00000000-0000-4000-8000-000000000099",
  ctaHref: "/go/1xbet",
  lastVerifiedIso: "2026-12-01T10:00:00.000Z",
  updatedAtIso: "2026-12-01T10:00:00.000Z",
  effectiveRank: 1,
  eligibleCountryCodes: ["BJ", "SN"],
};

const sampleBookmaker = {
  id: "00000000-0000-4000-8000-000000000010",
  name: "1xBet",
  slug: "1xbet",
  shortCode: "1X",
  logoUrl: null,
  foundedYear: 2007,
  appPlatforms: ["android", "ios"],
  finalScore: 8.5,
  activeOffersCount: 1,
  activePromoCount: 1,
  primaryOfferSlug: "welcome-1xbet",
  licenseSummary: "1668/JAZ · Curaçao",
  operatorLicenseNumber: "1668/JAZ",
  operatorLicenseAuthority: "Curaçao eGaming",
  paymentMethods: [],
};

vi.mock("@/modules/offers/public-offers-repo", () => ({
  listPublicOffersRepo: vi.fn(async ({ countryCode }: { countryCode: string }) => {
    const baseMeta = {
      countryCode,
      currencyCode: countryCode === "BJ" ? "XOF" : "EUR",
      isCountryCovered: countryCode === "BJ" || countryCode === "GLOBAL",
      activeCountries: [],
      paymentMethods: [],
    };
    if (countryCode === "BJ" || countryCode === "GLOBAL") {
      return { offers: [sampleOffer], meta: baseMeta };
    }
    return { offers: [], meta: baseMeta };
  }),
  queryPublishedOffersTx: vi.fn(),
}));

vi.mock("@/modules/offers/public-bookmakers-repo", () => ({
  listPublicBookmakersRepo: vi.fn(async ({ countryCode }: { countryCode: string }) => {
    const baseMeta = {
      countryCode,
      currencyCode: countryCode === "BJ" ? "XOF" : "EUR",
      isCountryCovered: countryCode === "BJ" || countryCode === "GLOBAL",
      activeCountries: [],
      paymentMethods: [],
    };
    if (countryCode === "BJ" || countryCode === "GLOBAL") {
      return { bookmakers: [sampleBookmaker], meta: baseMeta };
    }
    return { bookmakers: [], meta: baseMeta };
  }),
}));

vi.mock("@/modules/offers/public-promo-repo", () => ({
  listPublicPromoCodesRepo: vi.fn(async ({ countryCode }: { countryCode: string }) => ({
    codes:
      countryCode === "BJ" || countryCode === "GLOBAL"
        ? [
            {
              id: "p1",
              code: "CODE1X",
              description: "Bonus",
              bookmakerId: sampleBookmaker.id,
              bookmakerName: "1xBet",
              bookmakerSlug: "1xbet",
              bookmakerShortCode: "1X",
              bookmakerLogoUrl: null,
              offerId: sampleOffer.id,
              offerSlug: sampleOffer.offerSlug,
              offerTitle: sampleOffer.bonusHeadline,
              countryCode: null,
              ctaHref: "/go/1xbet",
              validUntilIso: null,
            },
          ]
        : [],
    meta: {
      countryCode,
      currencyCode: "EUR",
      isCountryCovered: countryCode === "BJ" || countryCode === "GLOBAL",
      activeCountries: [],
      paymentMethods: [],
    },
  })),
}));

vi.mock("@/modules/offers/public-offer-detail-repo", () => ({
  getPublicOfferBySlugRepo: vi.fn(async ({ countryCode }: { countryCode: string }) => {
    const eligible = countryCode === "BJ" || countryCode === "GLOBAL";
    return {
      eligibleInCountry: eligible,
      requestedCountryCode: countryCode,
      offer: eligible
        ? sampleOffer
        : { ...sampleOffer, ctaHref: undefined, promoCode: undefined, promoCodeId: null },
      terms: [{ id: "t1", title: "Rollover", body: "5x" }],
      positiveHighlights: ["Retraits rapides"],
      negativeHighlights: ["Délai 7 jours"],
      eligibleCountries: [
        { code: "BJ", nameFr: "Bénin", nameEn: "Benin", currencyCode: "XOF", defaultLocale: "fr" },
      ],
      neighboringOffers: [],
    };
  }),
  comparePublicOffersRepo: vi.fn(async () => ({
    items: [],
    meta: {
      countryCode: "US",
      currencyCode: "EUR",
      isCountryCovered: false,
      activeCountries: [],
      paymentMethods: [],
    },
  })),
}));

vi.mock("@/modules/offers/public-bookmaker-detail-repo", () => ({
  getPublicBookmakerBySlugRepo: vi.fn(),
}));

vi.mock("@/modules/offers/public-catalog-meta-repo", () => ({
  getPublicCatalogMetaRepo: vi.fn(),
}));

import {
  getOffer,
  listBookmakers,
  listOffers,
  listPromoCodes,
} from "@/modules/offers/public-service";

describe("Lot 1 — Repli géographique GLOBAL & fiche inéligible", () => {
  it("retourne les offres du pays couvert sans repli GLOBAL", async () => {
    const res = await listOffers({ countryCode: "BJ", locale: "fr" });
    expect(res.offers).toHaveLength(1);
    expect(res.meta.fallbackApplied).toBeUndefined();
    expect(res.meta.countryCode).toBe("BJ");
  });

  it("replie automatiquement /offres, /bookmakers et /codes-promo sur GLOBAL pour un pays non couvert (US)", async () => {
    const offersRes = await listOffers({ countryCode: "US", locale: "fr" });
    expect(offersRes.offers).toHaveLength(1);
    expect(offersRes.meta.fallbackApplied).toBe(true);
    expect(offersRes.meta.displayedCountryCode).toBe("GLOBAL");

    const bmRes = await listBookmakers("US");
    expect(bmRes.bookmakers).toHaveLength(1);
    expect(bmRes.meta.fallbackApplied).toBe(true);
    expect(bmRes.meta.displayedCountryCode).toBe("GLOBAL");

    const promoRes = await listPromoCodes({ countryCode: "US", locale: "fr" });
    expect(promoRes.codes).toHaveLength(1);
    expect(promoRes.meta.fallbackApplied).toBe(true);
    expect(promoRes.meta.displayedCountryCode).toBe("GLOBAL");
  });

  it("conserve le contenu éditorial d'une fiche inéligible tout en masquant CTA et code promo", async () => {
    const detail = await getOffer({ slug: "welcome-1xbet", countryCode: "US", locale: "fr" });
    expect(detail).not.toBeNull();
    expect(detail?.eligibleInCountry).toBe(false);
    expect(detail?.offer.ctaHref).toBeUndefined();
    expect(detail?.offer.promoCode).toBeUndefined();
    expect(detail?.terms).toHaveLength(1);
    expect(detail?.positiveHighlights).toEqual(["Retraits rapides"]);
    expect(detail?.eligibleCountries.map((c) => c.code)).toEqual(["BJ"]);
  });
});
