import { defineRouting } from "next-intl/routing";
import { DEFAULT_LOCALE, LOCALES } from "@/lib/i18n/config";

export const routing = defineRouting({
  locales: LOCALES,
  defaultLocale: DEFAULT_LOCALE,
  localePrefix: "always",
  localeDetection: true,
  pathnames: {
    "/": "/",
    "/methodologie": {
      fr: "/methodologie",
      en: "/methodology",
    },
    "/offres": {
      fr: "/offres",
      en: "/offers",
    },
    "/offres/[slug]": {
      fr: "/offres/[slug]",
      en: "/offers/[slug]",
    },
    "/codes-promo": {
      fr: "/codes-promo",
      en: "/promo-codes",
    },
    "/pronostics": {
      fr: "/pronostics",
      en: "/predictions",
    },
    "/pronostics/historique": {
      fr: "/pronostics/historique",
      en: "/predictions/history",
    },
    "/pronostics/visuels": {
      fr: "/pronostics/visuels",
      en: "/predictions/visuals",
    },
    "/pronostics/[fixtureId]": {
      fr: "/pronostics/[fixtureId]",
      en: "/predictions/[fixtureId]",
    },
    "/communaute": {
      fr: "/communaute",
      en: "/community",
    },
    "/comparateur": {
      fr: "/comparateur",
      en: "/compare",
    },
    "/jeu-responsable": {
      fr: "/jeu-responsable",
      en: "/responsible-gambling",
    },
    "/confidentialite": {
      fr: "/confidentialite",
      en: "/privacy",
    },
    "/affiliation": {
      fr: "/affiliation",
      en: "/affiliate-disclosure",
    },
    "/mentions-legales": {
      fr: "/mentions-legales",
      en: "/legal-notice",
    },
    "/pays/[pays]": {
      fr: "/pays/[pays]",
      en: "/countries/[pays]",
    },
    "/bookmakers": "/bookmakers",
    "/bookmakers/[slug]": "/bookmakers/[slug]",
    "/connexion": "/connexion",
    "/inscription": "/inscription",
    "/verification": "/verification",
    "/compte": "/compte",
    "/admin": "/admin",
  },
});
