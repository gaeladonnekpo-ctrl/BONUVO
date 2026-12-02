import { Globe2 } from "lucide-react";
import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { OfferCard } from "@/components/business/OfferCard";
import { PaymentMethodList } from "@/components/business/PaymentMethodList";
import { UiBadge } from "@/components/ui/badge";
import type { AppLocale } from "@/lib/i18n/config";
import { localizePublicPathname } from "@/lib/i18n/localized-paths";
import { buildLocalizedMetadata } from "@/lib/i18n/metadata";
import { buildBreadcrumbJsonLd, serializeSafeJsonLd } from "@/lib/seo/json-ld";
import { resolvePublicSiteUrl } from "@/lib/seo/site-url";
import { BookmakerGrid } from "@/modules/offers/components/BookmakerGrid";
import { PageViewTracker } from "@/modules/offers/components/PageViewTracker";
import { getCountryLandingPageData } from "@/modules/offers/public-country-pages";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; pays: string }>;
}) {
  const { locale, pays } = await params;
  const resolvedLocale: AppLocale = locale === "en" ? "en" : "fr";
  const data = await getCountryLandingPageData({ paysSlug: pays, locale: resolvedLocale });

  if (!data) {
    notFound();
  }

  const countryName = resolvedLocale === "en" ? data.country.nameEn : data.country.nameFr;

  return buildLocalizedMetadata({
    locale: resolvedLocale,
    pathname: `/pays/${data.slug}`,
    title:
      resolvedLocale === "en"
        ? `Best Bookmakers & Promo Codes in ${countryName} (${data.country.currencyCode}) | BONUVO`
        : `Meilleurs bookmakers et codes promo : ${countryName} (${data.country.currencyCode}) | BONUVO`,
    description:
      resolvedLocale === "en"
        ? `Verified betting offers, local payment methods and promo codes in ${countryName} (${data.country.currencyCode}).`
        : `Offres vérifiées, moyens de paiement locaux et codes promo disponibles en ${countryName} (${data.country.currencyCode}).`,
  });
}

export default async function CountryLandingPage({
  params,
}: {
  params: Promise<{ locale: string; pays: string }>;
}) {
  const { locale, pays } = await params;
  setRequestLocale(locale);
  const resolvedLocale: "fr" | "en" = locale === "en" ? "en" : "fr";
  const isEn = resolvedLocale === "en";

  const data = await getCountryLandingPageData({ paysSlug: pays, locale: resolvedLocale });
  if (!data) {
    notFound();
  }

  const countryName = isEn ? data.country.nameEn : data.country.nameFr;
  const siteBase = resolvePublicSiteUrl();
  const pageUrl = `${siteBase}/${resolvedLocale}${localizePublicPathname(`/pays/${data.slug}`, resolvedLocale)}`;
  const breadcrumbJsonLd = serializeSafeJsonLd(
    buildBreadcrumbJsonLd([
      { name: "BONUVO", url: `${siteBase}/${resolvedLocale}` },
      { name: countryName, url: pageUrl },
    ]),
  );

  return (
    <div className="mx-auto max-w-[1200px] space-y-8 px-4 py-8 sm:px-6 sm:py-10">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: breadcrumbJsonLd }} />
      <PageViewTracker
        path={`/${resolvedLocale}/pays/${data.slug}`}
        countryCode={data.country.code}
      />

      <header className="space-y-2 border-b border-border pb-5">
        <div className="flex flex-wrap items-center gap-2">
          <Globe2 className="h-5 w-5 text-accent" aria-hidden="true" />
          <h1 className="font-display text-2xl font-bold text-fg sm:text-3xl">
            {isEn
              ? `Verified Bookmakers & Offers — ${countryName}`
              : `Bookmakers et offres vérifiées — ${countryName}`}
          </h1>
          <UiBadge tone="neutral">{data.country.currencyCode}</UiBadge>
        </div>
        <p className="text-sm text-fg-muted sm:text-base">
          {isEn
            ? `${data.offers.length} active offers and local payment methods verified in ${countryName}.`
            : `${data.offers.length} offres actives et moyens de paiement locaux vérifiés pour ${countryName}.`}
        </p>
      </header>

      {data.meta.paymentMethods.length > 0 ? (
        <section className="space-y-3">
          <h2 className="font-display text-lg font-bold text-fg">
            {isEn ? "Local payment methods" : "Moyens de paiement locaux"}
          </h2>
          <PaymentMethodList items={data.meta.paymentMethods} />
        </section>
      ) : null}

      <section className="space-y-4">
        <h2 className="font-display text-xl font-bold text-fg">
          {isEn ? "Eligible offers" : "Offres éligibles"}
        </h2>
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {data.offers.map((offer) => (
            <OfferCard
              key={offer.id}
              countryCode={data.country.code}
              offer={{ ...offer, detailHref: `/offres/${offer.offerSlug}` }}
            />
          ))}
        </div>
      </section>

      {data.bookmakers.length > 0 ? (
        <section className="space-y-4">
          <h2 className="font-display text-xl font-bold text-fg">
            {isEn ? "Bookmakers" : "Bookmakers"}
          </h2>
          <BookmakerGrid bookmakers={data.bookmakers} />
        </section>
      ) : null}
    </div>
  );
}
