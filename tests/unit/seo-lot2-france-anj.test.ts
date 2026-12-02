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

vi.mock("@/modules/offers/public-offers-repo", () => ({
  listPublicOffersRepo: vi.fn(async ({ countryCode }: { countryCode: string }) => ({
    offers:
      countryCode === "FR"
        ? []
        : [
            {
              id: "o1",
              offerSlug: "welcome-1xbet",
              offerType: "welcome",
              bookmakerId: "b1",
              bookmakerSlug: "1xbet",
              bookmakerName: "1xBet",
              bookmakerShortName: "1X",
              bookmakerLogoUrl: null,
              bonusHeadline: "100%",
              bonusAmountDisplay: "100 EUR",
              bonusAmountNumber: 100,
              bonusPercentage: 100,
              minDepositNumber: 10,
              minOddsNumber: 1.4,
              currencyCode: "EUR",
              ratingScore: 8.5,
              ratingMax: 10,
              badges: [],
              highlights: [],
              paymentMethods: [],
              paymentMethodSlugs: [],
              ctaHref: "/go/1xbet",
              lastVerifiedIso: null,
              updatedAtIso: "2026-12-01T00:00:00.000Z",
              effectiveRank: 1,
              eligibleCountryCodes: ["GLOBAL"],
            },
          ],
    meta: {
      countryCode,
      currencyCode: "EUR",
      isCountryCovered: false,
      activeCountries: [],
      paymentMethods: [],
    },
  })),
  queryPublishedOffersTx: vi.fn(),
}));

vi.mock("@/modules/offers/public-bookmakers-repo", () => ({
  listPublicBookmakersRepo: vi.fn(async ({ countryCode }: { countryCode: string }) => ({
    bookmakers: countryCode === "FR" ? [] : [{ id: "b1", name: "1xBet", slug: "1xbet" }],
    meta: {
      countryCode,
      currencyCode: "EUR",
      isCountryCovered: false,
      activeCountries: [],
      paymentMethods: [],
    },
  })),
}));

vi.mock("@/modules/offers/public-promo-repo", () => ({
  listPublicPromoCodesRepo: vi.fn(async ({ countryCode }: { countryCode: string }) => ({
    codes: countryCode === "FR" ? [] : [{ id: "p1", code: "BONUVO" }],
    meta: {
      countryCode,
      currencyCode: "EUR",
      isCountryCovered: false,
      activeCountries: [],
      paymentMethods: [],
    },
  })),
}));

vi.mock("@/modules/offers/public-offer-detail-repo", () => ({
  getPublicOfferBySlugRepo: vi.fn(),
  comparePublicOffersRepo: vi.fn(async ({ countryCode }: { countryCode: string }) => ({
    items: [],
    meta: {
      countryCode,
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

import { bookmakerInputSchema } from "@/modules/offers/schema";
import { listBookmakers, listOffers, listPromoCodes } from "@/modules/offers/public-service";

describe("Lot 2 — Conformité France (ANJ)", () => {
  it("valide le champ licensedInFrance dans bookmakerInputSchema avec false par défaut", () => {
    const parsed = bookmakerInputSchema.parse({
      name: "Test",
      slug: "test-bm",
      allowedHosts: ["example.com"],
    });
    expect(parsed.licensedInFrance).toBe(false);

    const parsedTrue = bookmakerInputSchema.parse({
      name: "Test ANJ",
      slug: "test-anj",
      allowedHosts: ["example.fr"],
      licensedInFrance: true,
    });
    expect(parsedTrue.licensedInFrance).toBe(true);
  });

  it("ne replie jamais FR vers le catalogue GLOBAL quand aucun opérateur n'est agréé ANJ", async () => {
    const offersRes = await listOffers({ countryCode: "FR", locale: "fr" });
    expect(offersRes.offers).toHaveLength(0);
    expect(offersRes.meta.fallbackApplied).toBeUndefined();

    const bmRes = await listBookmakers("FR");
    expect(bmRes.bookmakers).toHaveLength(0);
    expect(bmRes.meta.fallbackApplied).toBeUndefined();

    const promoRes = await listPromoCodes({ countryCode: "FR", locale: "fr" });
    expect(promoRes.codes).toHaveLength(0);
    expect(promoRes.meta.fallbackApplied).toBeUndefined();
  });
});
