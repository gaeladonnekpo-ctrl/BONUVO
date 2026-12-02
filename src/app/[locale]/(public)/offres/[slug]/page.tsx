import { AlertTriangle, ArrowLeft, CheckCircle2 } from "lucide-react";
import Image from "next/image";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { OfferCard } from "@/components/business/OfferCard";
import { UiBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Link } from "@/i18n/navigation";
import type { AppLocale } from "@/lib/i18n/config";
import { localizePublicPathname } from "@/lib/i18n/localized-paths";
import { buildLocalizedMetadata } from "@/lib/i18n/metadata";
import { buildBreadcrumbJsonLd, serializeSafeJsonLd } from "@/lib/seo/json-ld";
import { resolvePublicSiteUrl } from "@/lib/seo/site-url";
import { PageViewTracker } from "@/modules/offers/components/PageViewTracker";
import { TermsPanel } from "@/modules/offers/components/TermsPanel";
import { getOffer } from "@/modules/offers/public-service";
import { resolvePublicRequestCountry } from "@/server/geo/request-country";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  const resolvedLocale: AppLocale = locale === "en" ? "en" : "fr";
  const detail = await getOffer({ slug, countryCode: "GLOBAL", locale: resolvedLocale });

  if (!detail) {
    notFound();
  }

  return buildLocalizedMetadata({
    locale: resolvedLocale,
    pathname: `/offres/${slug}`,
    title: `${detail.offer.bookmakerName} — ${detail.offer.bonusHeadline} | BONUVO`,
    description: `${detail.offer.bonusAmountDisplay} · ${detail.offer.rolloverText || detail.offer.bonusHeadline}`,
  });
}

export default async function OfferDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ locale, slug }, sp] = await Promise.all([params, searchParams]);
  setRequestLocale(locale);
  const resolvedLocale: "fr" | "en" = locale === "en" ? "en" : "fr";
  const queryCountry = typeof sp.pays === "string" ? sp.pays : undefined;
  const countryCode = await resolvePublicRequestCountry(queryCountry);

  const [t, tCard, detail] = await Promise.all([
    getTranslations("publicCatalog"),
    getTranslations("offerCard"),
    getOffer({ slug, countryCode, locale: resolvedLocale }),
  ]);

  if (!detail) {
    notFound();
  }

  const jsonLd = serializeSafeJsonLd({
    "@context": "https://schema.org",
    "@type": "Offer",
    name: `${detail.offer.bookmakerName} — ${detail.offer.bonusHeadline}`,
    priceCurrency: detail.offer.currencyCode,
    availability: "https://schema.org/InStock",
  });

  const siteBase = resolvePublicSiteUrl();
  const breadcrumbJsonLd = serializeSafeJsonLd(
    buildBreadcrumbJsonLd([
      { name: "BONUVO", url: `${siteBase}/${resolvedLocale}` },
      {
        name: t("offersTitle"),
        url: `${siteBase}/${resolvedLocale}${localizePublicPathname("/offres", resolvedLocale)}`,
      },
      {
        name: `${detail.offer.bookmakerName} — ${detail.offer.bonusHeadline}`,
        url: `${siteBase}/${resolvedLocale}${localizePublicPathname(`/offres/${slug}`, resolvedLocale)}`,
      },
    ]),
  );

  return (
    <div className="mx-auto max-w-[1100px] space-y-8 px-4 py-8 sm:px-6 sm:py-10">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: breadcrumbJsonLd }} />
      <PageViewTracker
        eventType="offer_view"
        path={`/${resolvedLocale}/offres/${slug}`}
        offerId={detail.offer.id}
        bookmakerId={detail.offer.bookmakerId}
        countryCode={countryCode}
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button asChild variant="ghost" size="sm">
          <Link href="/offres">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>{t("offersTitle")}</span>
          </Link>
        </Button>
        <div className="flex flex-wrap gap-1.5">
          {detail.eligibleCountries.map((country) => (
            <UiBadge key={country.code} tone="neutral">
              {country.code}
            </UiBadge>
          ))}
        </div>
      </div>

      {detail.eligibleInCountry ? (
        <OfferCard offer={detail.offer} countryCode={countryCode} />
      ) : (
        <section
          aria-label={t("offerIneligibleTitle", { country: detail.requestedCountryCode })}
          className="rounded-card border border-warning/40 bg-warning/5 p-6"
        >
          <div className="flex flex-wrap items-center gap-4 border-b border-border/60 pb-4">
            {detail.offer.bookmakerLogoUrl ? (
              <Image
                src={detail.offer.bookmakerLogoUrl}
                alt={detail.offer.bookmakerName}
                width={48}
                height={48}
                className="h-12 w-12 rounded-full border border-border-strong bg-surface-elevated object-contain p-1"
              />
            ) : (
              <span className="flex h-12 w-12 items-center justify-center rounded-full border border-border-strong bg-surface-elevated font-display text-sm font-bold text-accent">
                {detail.offer.bookmakerShortName}
              </span>
            )}
            <div className="min-w-0 flex-1">
              <h1 className="font-display text-xl font-bold text-fg sm:text-2xl">
                {detail.offer.bookmakerName} — {detail.offer.bonusHeadline}
              </h1>
              {detail.offer.lastVerifiedIso ? (
                <p className="text-xs text-fg-muted">
                  {new Date(detail.offer.lastVerifiedIso).toLocaleDateString(
                    resolvedLocale === "en" ? "en-US" : "fr-FR",
                  )}
                </p>
              ) : null}
            </div>
          </div>
          <div className="mt-4 flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-warning" aria-hidden="true" />
            <div className="space-y-1.5">
              <h2 className="font-display text-base font-bold text-fg">
                {t("offerIneligibleTitle", { country: detail.requestedCountryCode })}
              </h2>
              <p className="text-sm text-fg-muted">{t("offerIneligibleDescription")}</p>
              <p className="text-xs font-medium text-fg-muted">
                {t("offerIneligibleEligibleList")}{" "}
                {detail.eligibleCountries.map((c) => c.code).join(", ") || "—"}
              </p>
            </div>
          </div>
        </section>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">{t("offerDetailStepsTitle")}</CardTitle>
        </CardHeader>
        <CardContent>
          <ol className="space-y-3 text-sm text-fg">
            {[t("offerDetailStep1"), t("offerDetailStep2"), t("offerDetailStep3")].map(
              (step, idx) => (
                <li key={step} className="flex items-start gap-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent/15 font-mono text-xs font-bold text-accent">
                    {idx + 1}
                  </span>
                  <span className="flex items-start gap-2 pt-0.5">
                    <CheckCircle2
                      className="mt-0.5 h-4 w-4 shrink-0 text-trust"
                      aria-hidden="true"
                    />
                    <span>{step}</span>
                  </span>
                </li>
              ),
            )}
          </ol>
        </CardContent>
      </Card>

      <TermsPanel
        title={t("offerDetailTermsTitle")}
        terms={detail.terms}
        positiveHighlights={detail.positiveHighlights}
        negativeHighlights={detail.negativeHighlights}
        adultNotice={tCard("adultNotice")}
      />

      {detail.neighboringOffers.length > 0 ? (
        <section className="space-y-4">
          <h2 className="font-display text-xl font-bold text-fg">
            {t("offerDetailNeighborsTitle")}
          </h2>
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            {detail.neighboringOffers.map((item) => (
              <OfferCard
                key={item.id}
                countryCode={countryCode}
                offer={{ ...item, detailHref: `/offres/${item.offerSlug}` }}
              />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
