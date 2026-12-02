import { describe, expect, it } from "vitest";
import { localizePublicPathname, resolveLegacyEnRedirectPath } from "@/lib/i18n/localized-paths";
import { buildLocalizedMetadata } from "@/lib/i18n/metadata";
import { buildFixtureSlug } from "@/modules/ai/slug";

describe("Lot 4 — Slugs localisés & slugs des pronostics", () => {
  it("localise les chemins FR vers EN et génère les hreflang correspondants", () => {
    expect(localizePublicPathname("/methodologie", "en")).toBe("/methodology");
    expect(localizePublicPathname("/offres/1xbet-welcome", "en")).toBe("/offers/1xbet-welcome");
    expect(localizePublicPathname("/codes-promo", "en")).toBe("/promo-codes");
    expect(localizePublicPathname("/pronostics/marseille-vs-le-mans-2026-11-22", "en")).toBe(
      "/predictions/marseille-vs-le-mans-2026-11-22",
    );

    const meta = buildLocalizedMetadata({
      locale: "en",
      pathname: "/methodologie",
      title: "Methodology",
      description: "Desc",
    });
    expect(meta.alternates?.canonical).toBe("/en/methodology");
    expect(meta.alternates?.languages).toEqual({
      fr: "/fr/methodologie",
      en: "/en/methodology",
      "x-default": "/fr/methodologie",
    });
  });

  it("détecte les anciennes URL anglaises pour redirection 301", () => {
    expect(resolveLegacyEnRedirectPath("/methodologie")).toBe("/methodology");
    expect(resolveLegacyEnRedirectPath("/offres/bonus-1xbet")).toBe("/offers/bonus-1xbet");
    expect(resolveLegacyEnRedirectPath("/methodology")).toBeNull();
  });

  it("génère des slugs de matchs en minuscules sans accents", () => {
    expect(
      buildFixtureSlug({
        homeTeamName: "Saint-Étienne",
        awayTeamName: "Marseille",
        kickoffAt: "2026-11-22T20:00:00.000Z",
      }),
    ).toBe("saint-etienne-vs-marseille-2026-11-22");
  });
});
