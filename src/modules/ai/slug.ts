function slugifyPart(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function buildFixtureSlug(params: {
  homeTeamName: string;
  awayTeamName: string;
  kickoffAt: Date | string;
}): string {
  const dateObj = params.kickoffAt instanceof Date ? params.kickoffAt : new Date(params.kickoffAt);
  const datePart = Number.isNaN(dateObj.getTime())
    ? "unknown-date"
    : dateObj.toISOString().slice(0, 10);
  const home = slugifyPart(params.homeTeamName) || "home";
  const away = slugifyPart(params.awayTeamName) || "away";
  return `${home}-vs-${away}-${datePart}`;
}
