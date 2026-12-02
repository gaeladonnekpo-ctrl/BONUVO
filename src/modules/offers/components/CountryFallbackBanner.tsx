import { Globe2 } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { CountrySwitcher } from "@/components/layout/CountrySwitcher";

export interface CountryFallbackBannerProps {
  countryCode: string;
}

export async function CountryFallbackBanner({ countryCode }: CountryFallbackBannerProps) {
  const t = await getTranslations("publicCatalog");

  return (
    <div
      role="status"
      className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-surface-subtle px-4 py-3 text-xs text-fg-muted sm:text-sm"
    >
      <div className="flex items-center gap-2.5">
        <Globe2 className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
        <p>{t("countryFallbackBanner", { country: countryCode })}</p>
      </div>
      <CountrySwitcher initialCountry={countryCode} />
    </div>
  );
}
