import { describe, expect, it } from "vitest";
import {
  buildBookmakerFaqJsonLd,
  buildBreadcrumbJsonLd,
  buildOrganizationJsonLd,
  buildSportsEventJsonLd,
} from "@/lib/seo/json-ld";
import { resolvePublicSiteUrl } from "@/lib/seo/site-url";

describe("Lots 5 & 6 — JSON-LD & Site URL", () => {
  it("résout https://www.bonuvofr.com par défaut", () => {
    const prev = process.env.NEXT_PUBLIC_SITE_URL;
    delete process.env.NEXT_PUBLIC_SITE_URL;
    expect(resolvePublicSiteUrl()).toBe("https://www.bonuvofr.com");
    if (prev !== undefined) process.env.NEXT_PUBLIC_SITE_URL = prev;
  });

  it("génère Organization, BreadcrumbList, SportsEvent et FAQPage depuis les données réelles", () => {
    const org = buildOrganizationJsonLd({
      siteBase: "https://www.bonuvofr.com",
      sameAs: ["https://t.me/bonuvo"],
    });
    expect(org["@type"]).toBe("Organization");
    expect(org.url).toBe("https://www.bonuvofr.com");

    const bc = buildBreadcrumbJsonLd([
      { name: "BONUVO", url: "https://www.bonuvofr.com/fr" },
      { name: "Bookmakers", url: "https://www.bonuvofr.com/fr/bookmakers" },
    ]);
    expect(bc["@type"]).toBe("BreadcrumbList");
    expect(Array.isArray(bc.itemListElement)).toBe(true);

    const faq = buildBookmakerFaqJsonLd({
      locale: "fr",
      detail: {
        eligibleInCountry: true,
        requestedCountryCode: "BJ",
        bookmaker: {
          id: "b1",
          name: "1xBet",
          slug: "1xbet",
          shortCode: "1X",
          logoUrl: null,
          foundedYear: 2007,
          appPlatforms: ["android", "ios"],
          finalScore: 8.5,
          activeOffersCount: 1,
          activePromoCount: 1,
          licenseSummary: "1668/JAZ · Curaçao",
          paymentMethods: [{ slug: "mtn", name: "MTN MoMo", category: "mobile_money" }],
          description: "Desc",
        },
        rating: null,
        countryLicenses: [
          {
            countryCode: "BJ",
            countryNameFr: "Bénin",
            countryNameEn: "Benin",
            localLicense: "",
            authorityName: "",
            countryScore: null,
          },
        ],
        paymentMethods: [{ slug: "mtn", name: "MTN MoMo", category: "mobile_money" }],
        activeOffers: [],
        activePromoCodes: [],
      },
    });
    expect(faq).not.toBeNull();
    expect(faq?.["@type"]).toBe("FAQPage");

    const ev = buildSportsEventJsonLd({
      url: "https://www.bonuvofr.com/fr/pronostics/om-vs-psg-2026-12-01",
      fixture: {
        id: "f1",
        slug: "om-vs-psg-2026-12-01",
        leagueId: "l1",
        leagueName: "Ligue 1",
        leagueLogo: "",
        countryName: "France",
        kickoffAt: "2026-12-01T20:00:00.000Z",
        venueName: "Orange Vélodrome",
        roundLabel: "J14",
        fixtureStatus: "scheduled",
        homeTeamId: "t1",
        homeTeamName: "Marseille",
        homeTeamLogo: "",
        awayTeamId: "t2",
        awayTeamName: "PSG",
        awayTeamLogo: "",
        homeGoals: null,
        awayGoals: null,
        providerName: "API-Football",
        lastIngestedAt: null,
        predictions: [],
      },
    });
    expect(ev["@type"]).toBe("SportsEvent");
    expect(ev.name).toBe("Marseille vs PSG");
  });
});
