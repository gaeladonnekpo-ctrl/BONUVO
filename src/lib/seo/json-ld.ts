import type { PublicFixtureDto } from "@/modules/ai/service/public-ai-types";
import type { PublicBookmakerDetailData } from "@/modules/offers/public-types";

export function serializeSafeJsonLd(data: Record<string, unknown>): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

export function buildOrganizationJsonLd(params: {
  siteBase: string;
  sameAs: readonly string[];
}): Record<string, unknown> {
  const base = params.siteBase.replace(/\/+$/, "");
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "BONUVO",
    url: base,
    logo: `${base}/icon.svg`,
    sameAs: [...params.sameAs],
  };
}

export function buildBreadcrumbJsonLd(
  items: ReadonlyArray<{ name: string; url: string }>,
): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((entry, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: entry.name,
      item: entry.url,
    })),
  };
}

export function buildBookmakerFaqJsonLd(params: {
  detail: PublicBookmakerDetailData;
  locale: "fr" | "en";
}): Record<string, unknown> | null {
  const { detail, locale } = params;
  const isEn = locale === "en";
  const name = detail.bookmaker.name;
  const qa: Array<{ question: string; answer: string }> = [];

  if (detail.bookmaker.licenseSummary) {
    qa.push({
      question: isEn
        ? `Is ${name} a licensed bookmaker?`
        : `${name} dispose-t-il d'une licence vérifiée ?`,
      answer: isEn
        ? `${name} operates under the following verified license reference: ${detail.bookmaker.licenseSummary}.`
        : `${name} opère sous la référence de licence vérifiée suivante : ${detail.bookmaker.licenseSummary}.`,
    });
  }

  if (detail.paymentMethods.length > 0) {
    const names = detail.paymentMethods
      .slice(0, 6)
      .map((p) => p.name)
      .join(", ");
    const firstMinDeposit = detail.paymentMethods.find(
      (p) => p.minDepositDisplay,
    )?.minDepositDisplay;
    qa.push({
      question: isEn
        ? `What payment methods are accepted on ${name}?`
        : `Quels moyens de paiement sont acceptés sur ${name} ?`,
      answer: isEn
        ? `Verified payment methods on ${name} include: ${names}.${firstMinDeposit ? ` Minimum deposit starts from ${firstMinDeposit}.` : ""}`
        : `Les moyens de paiement vérifiés sur ${name} incluent : ${names}.${firstMinDeposit ? ` Dépôt minimum constaté à partir de ${firstMinDeposit}.` : ""}`,
    });
  }

  if (detail.eligibleInCountry && detail.activeOffers.length > 0) {
    const offer = detail.activeOffers[0]!;
    qa.push({
      question: isEn
        ? `What is the current welcome bonus on ${name}?`
        : `Quel est le bonus actuel proposé par ${name} ?`,
      answer: isEn
        ? `${name} currently lists ${offer.bonusHeadline} (${offer.bonusAmountDisplay}).${offer.rolloverText ? ` Wagering terms: ${offer.rolloverText}.` : ""}`
        : `${name} propose actuellement : ${offer.bonusHeadline} (${offer.bonusAmountDisplay}).${offer.rolloverText ? ` Conditions : ${offer.rolloverText}.` : ""}`,
    });
  }

  if (detail.countryLicenses.length > 0) {
    const countriesList = detail.countryLicenses
      .slice(0, 8)
      .map((c) => (isEn ? c.countryNameEn : c.countryNameFr))
      .join(", ");
    qa.push({
      question: isEn
        ? `In which countries is ${name} available on BONUVO?`
        : `Dans quels pays ${name} est-il éligible sur BONUVO ?`,
      answer: isEn
        ? `${name} is covered in the following BONUVO markets: ${countriesList}.`
        : `${name} est couvert dans les pays suivants sur BONUVO : ${countriesList}.`,
    });
  }

  if (detail.bookmaker.finalScore !== null) {
    qa.push({
      question: isEn
        ? `What is BONUVO's rating for ${name}?`
        : `Quelle note BONUVO attribue-t-il à ${name} ?`,
      answer: isEn
        ? `${name} holds an editorial score of ${detail.bookmaker.finalScore.toFixed(1)} / 10 based on BONUVO's evaluation criteria.`
        : `${name} obtient la note éditoriale de ${detail.bookmaker.finalScore.toFixed(1)} / 10 selon la grille d'évaluation BONUVO.`,
    });
  }

  if (qa.length < 2) return null;

  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: qa.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.answer,
      },
    })),
  };
}

export function buildSportsEventJsonLd(params: {
  fixture: PublicFixtureDto;
  url: string;
}): Record<string, unknown> {
  const { fixture, url } = params;
  return {
    "@context": "https://schema.org",
    "@type": "SportsEvent",
    name: `${fixture.homeTeamName} vs ${fixture.awayTeamName}`,
    startDate: fixture.kickoffAt,
    url,
    sport: "Football",
    homeTeam: {
      "@type": "SportsTeam",
      name: fixture.homeTeamName,
    },
    awayTeam: {
      "@type": "SportsTeam",
      name: fixture.awayTeamName,
    },
    ...(fixture.venueName
      ? {
          location: {
            "@type": "Place",
            name: fixture.venueName,
          },
        }
      : {}),
    superEvent: {
      "@type": "SportsEvent",
      name: fixture.leagueName,
    },
  };
}
