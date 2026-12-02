export const DEFAULT_PRODUCTION_SITE_URL = "https://www.bonuvofr.com";

export function resolvePublicSiteUrl(): string {
  const raw = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (!raw) return DEFAULT_PRODUCTION_SITE_URL;
  return raw.replace(/\/+$/, "");
}
