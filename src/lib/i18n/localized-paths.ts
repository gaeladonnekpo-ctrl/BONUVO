import type { AppLocale } from "./config";

export const LOCALIZED_SEGMENT_PAIRS = [
  { fr: "/methodologie", en: "/methodology" },
  { fr: "/offres", en: "/offers" },
  { fr: "/codes-promo", en: "/promo-codes" },
  { fr: "/pronostics/historique", en: "/predictions/history" },
  { fr: "/pronostics/visuels", en: "/predictions/visuals" },
  { fr: "/pronostics", en: "/predictions" },
  { fr: "/communaute", en: "/community" },
  { fr: "/comparateur", en: "/compare" },
  { fr: "/jeu-responsable", en: "/responsible-gambling" },
  { fr: "/confidentialite", en: "/privacy" },
  { fr: "/affiliation", en: "/affiliate-disclosure" },
  { fr: "/mentions-legales", en: "/legal-notice" },
  { fr: "/pays", en: "/countries" },
] as const;

/**
 * Translates an internal French-canonical pathname (e.g. `/offres/1xbet`)
 * into its localized public pathname for `locale` (e.g. `/en/offers/1xbet`).
 */
export function localizePublicPathname(pathname: string, locale: AppLocale): string {
  const clean = pathname.startsWith("/") ? pathname : `/${pathname}`;
  if (locale === "fr") return clean === "/" ? "" : clean;

  for (const pair of LOCALIZED_SEGMENT_PAIRS) {
    if (clean === pair.fr || clean.startsWith(`${pair.fr}/`)) {
      return `${pair.en}${clean.slice(pair.fr.length)}`;
    }
  }
  return clean === "/" ? "" : clean;
}

/**
 * Returns the localized English path if an English request hits a legacy French path
 * (e.g. `/en/methodologie` -> `/methodology`), or `null` if no redirect is needed.
 */
export function resolveLegacyEnRedirectPath(pathWithoutLocale: string): string | null {
  for (const pair of LOCALIZED_SEGMENT_PAIRS) {
    if (pathWithoutLocale === pair.fr || pathWithoutLocale.startsWith(`${pair.fr}/`)) {
      return `${pair.en}${pathWithoutLocale.slice(pair.fr.length)}`;
    }
  }
  return null;
}
