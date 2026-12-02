import { and, desc, eq, gte, inArray, lte } from "drizzle-orm";
import {
  humanizeAnalysisText,
  resolveDefaultLeagueLogo,
} from "@/modules/ai/service/ingestion-helpers";
import {
  getLiveTelemetry,
  isFixtureInActiveWindow,
  refreshLiveFixturesForLeagueIds,
} from "@/modules/ai/service/live-fixture-sync";
import { enrichKeyPlayersWithOfficialPhotos } from "@/modules/ai/service/player-photo-resolver";
import { getPublicPredictionStats } from "@/modules/ai/service/public-ai-stats";
import type {
  LeagueFilterOption,
  PublicFixtureDto,
  PublicPredictionCardDto,
} from "@/modules/ai/service/public-ai-types";
import { buildFixtureSlug } from "@/modules/ai/slug";
import { PUBLIC_CATALOG_CACHE_TAGS, withCatalogCache } from "@/server/cache/catalog-tags";
import { withAppDb } from "@/server/db/context";
import {
  fixtures,
  ingestionRuns,
  leagues,
  predictionResults,
  predictions,
  sportsProviders,
  standings,
  teamStatsSnapshots,
  teams,
} from "@/server/db/schema";

export { getPublicPredictionStats };
export type { LeagueFilterOption, PublicFixtureDto, PublicPredictionCardDto };

function mapPredictionCard(
  p: typeof predictions.$inferSelect,
  r: typeof predictionResults.$inferSelect | undefined,
): PublicPredictionCardDto {
  return {
    id: p.id,
    market: p.market,
    pickedSelection: p.pickedSelection,
    confidenceLevel: p.confidenceLevel,
    confidenceScore: Number(p.confidenceScore),
    probabilities: p.probabilitiesJson,
    expectedHomeGoals: Number(p.expectedHomeGoals),
    expectedAwayGoals: Number(p.expectedAwayGoals),
    analysisText: humanizeAnalysisText(p.analysisText),
    analysisStatus: p.analysisStatus,
    couponValidated: p.couponValidated,
    publishedAt: p.publishedAt ? p.publishedAt.toISOString() : null,
    lockedAt: p.lockedAt ? p.lockedAt.toISOString() : null,
    verdict: r?.verdict ?? (p.status === "void" ? "void" : null),
    brierScore: r?.brierScore !== null && r?.brierScore !== undefined ? Number(r.brierScore) : null,
    actualOutcome: r?.actualOutcome ?? null,
    settledAt: r?.settledAt ? r.settledAt.toISOString() : null,
  };
}

export async function queryPublicFixturesUncached(filter?: {
  leagueId?: string;
  upcomingOnly?: boolean;
  settledOnly?: boolean;
  fromDateIso?: string;
  toDateIso?: string;
  limit?: number;
}): Promise<{ fixtures: PublicFixtureDto[]; leagues: LeagueFilterOption[] }> {
  return withAppDb({ scope: "public_catalog" }, async (db) => {
    const now = new Date();
    const minKickoff = filter?.fromDateIso
      ? new Date(filter.fromDateIso)
      : new Date(now.getTime() - 45 * 24 * 3600_000);
    const maxKickoff = filter?.toDateIso
      ? new Date(filter.toDateIso)
      : new Date(now.getTime() + 14 * 24 * 3600_000);

    const rawLeagues = await db
      .select({
        id: leagues.id,
        externalId: leagues.externalId,
        name: leagues.name,
        countryName: leagues.countryName,
        logoUrl: leagues.logoUrl,
        priorityOrder: leagues.priorityOrder,
      })
      .from(leagues)
      .where(and(eq(leagues.active, true), eq(leagues.tracked, true)))
      .orderBy(leagues.priorityOrder);

    const conditions = [gte(fixtures.kickoffAt, minKickoff), lte(fixtures.kickoffAt, maxKickoff)];
    if (filter?.leagueId) conditions.push(eq(fixtures.leagueId, filter.leagueId));
    if (filter?.upcomingOnly) {
      conditions.push(eq(fixtures.fixtureStatus, "scheduled"));
      conditions.push(gte(fixtures.kickoffAt, now));
    }
    if (filter?.settledOnly) {
      conditions.push(
        inArray(fixtures.fixtureStatus, ["finished", "postponed", "cancelled", "abandoned"]),
      );
    }

    const fixRows = await db
      .select()
      .from(fixtures)
      .where(and(...conditions))
      .orderBy(filter?.settledOnly ? desc(fixtures.kickoffAt) : fixtures.kickoffAt)
      .limit(filter?.limit ?? (filter?.fromDateIso && filter?.toDateIso ? 250 : 120));

    const activeLeagueIds = new Set(fixRows.map((f) => f.leagueId));
    const dedupedLeaguesMap = new Map<string, LeagueFilterOption>();
    for (const l of rawLeagues) {
      const key = l.name.toLowerCase();
      const existing = dedupedLeaguesMap.get(key);
      if (!existing || activeLeagueIds.has(l.id)) {
        dedupedLeaguesMap.set(key, {
          id: l.id,
          externalId: l.externalId,
          name: l.name,
          countryName: l.countryName,
          logoUrl: l.logoUrl || resolveDefaultLeagueLogo(l.externalId, l.name),
        });
      }
    }
    const trackedLeagues = Array.from(dedupedLeaguesMap.values());

    if (fixRows.length === 0) return { fixtures: [], leagues: trackedLeagues };

    const fixtureIds = fixRows.map((f) => f.id);
    const teamIds = Array.from(new Set(fixRows.flatMap((f) => [f.homeTeamId, f.awayTeamId])));
    const leagueIds = Array.from(new Set(fixRows.map((f) => f.leagueId)));

    const [teamRows, leagueRows, predRows, resultRows, providerRows, runRows] = await Promise.all([
      db.select().from(teams).where(inArray(teams.id, teamIds)),
      db.select().from(leagues).where(inArray(leagues.id, leagueIds)),
      db
        .select()
        .from(predictions)
        .where(
          and(
            inArray(predictions.fixtureId, fixtureIds),
            inArray(predictions.status, ["published", "void"]),
          ),
        ),
      db.select().from(predictionResults).where(inArray(predictionResults.fixtureId, fixtureIds)),
      db.select({ id: sportsProviders.id, name: sportsProviders.name }).from(sportsProviders),
      db
        .select({
          providerId: ingestionRuns.providerId,
          finishedAt: ingestionRuns.finishedAt,
          startedAt: ingestionRuns.startedAt,
        })
        .from(ingestionRuns)
        .where(eq(ingestionRuns.status, "completed"))
        .orderBy(desc(ingestionRuns.startedAt))
        .limit(20),
    ]);

    const providerMap = new Map(providerRows.map((p) => [p.id, p.name]));
    const latestRunByProvider = new Map<string, Date>();
    for (const run of runRows) {
      if (!latestRunByProvider.has(run.providerId)) {
        latestRunByProvider.set(run.providerId, run.finishedAt ?? run.startedAt);
      }
    }
    const teamMap = new Map(teamRows.map((t) => [t.id, t]));
    const leagueMap = new Map(leagueRows.map((l) => [l.id, l]));
    const resultByPred = new Map(resultRows.map((r) => [r.predictionId, r]));
    const predsByFixture = new Map<string, PublicPredictionCardDto[]>();

    for (const p of predRows) {
      const list = predsByFixture.get(p.fixtureId) ?? [];
      list.push(mapPredictionCard(p, resultByPred.get(p.id)));
      predsByFixture.set(p.fixtureId, list);
    }

    const mapped = fixRows.map((f): PublicFixtureDto => {
      const l = leagueMap.get(f.leagueId);
      const lName = l?.name ?? "Football";
      const providerName = providerMap.get(f.providerId) ?? "Sports Data";
      const lastIngest = latestRunByProvider.get(f.providerId) ?? f.updatedAt;
      const liveTel = getLiveTelemetry(f.externalId);
      return {
        id: f.id,
        slug:
          f.slug ||
          buildFixtureSlug({
            homeTeamName: teamMap.get(f.homeTeamId)?.name ?? "Home",
            awayTeamName: teamMap.get(f.awayTeamId)?.name ?? "Away",
            kickoffAt: f.kickoffAt,
          }),
        leagueId: f.leagueId,
        leagueName: lName,
        leagueLogo: l?.logoUrl || resolveDefaultLeagueLogo(l?.externalId ?? "", lName),
        countryName: l?.countryName ?? "",
        kickoffAt: f.kickoffAt.toISOString(),
        venueName: f.venueName,
        roundLabel: f.roundLabel,
        fixtureStatus: f.fixtureStatus,
        livePhase: liveTel?.livePhase,
        statusDetail: liveTel?.statusDetail ?? null,
        displayClock: liveTel?.displayClock ?? null,
        period: liveTel?.period ?? null,
        homeTeamId: f.homeTeamId,
        homeTeamName: teamMap.get(f.homeTeamId)?.name ?? "Home",
        homeTeamLogo: teamMap.get(f.homeTeamId)?.logoUrl ?? "",
        awayTeamId: f.awayTeamId,
        awayTeamName: teamMap.get(f.awayTeamId)?.name ?? "Away",
        awayTeamLogo: teamMap.get(f.awayTeamId)?.logoUrl ?? "",
        homeGoals: f.homeGoals,
        awayGoals: f.awayGoals,
        providerName,
        lastIngestedAt: lastIngest ? lastIngest.toISOString() : null,
        predictions: predsByFixture.get(f.id) ?? [],
      };
    });

    return { fixtures: mapped, leagues: trackedLeagues };
  });
}

export async function listPublicFixtures(filter?: {
  leagueId?: string;
  upcomingOnly?: boolean;
  settledOnly?: boolean;
  limit?: number;
}) {
  const key = [
    "ai-fixtures-v2",
    filter?.leagueId ?? "all",
    filter?.upcomingOnly ? "up" : "any",
    filter?.settledOnly ? "settled" : "all",
    String(filter?.limit ?? 40),
  ];
  return withCatalogCache(() => queryPublicFixturesUncached(filter), key, [
    PUBLIC_CATALOG_CACHE_TAGS.predictions,
  ])();
}

async function queryPublicFixtureDetailUncached(fixtureId: string) {
  return withAppDb({ scope: "public_catalog" }, async (db) => {
    const [fix] = await db.select().from(fixtures).where(eq(fixtures.id, fixtureId)).limit(1);
    if (!fix) return null;
    const pairIds = [fix.homeTeamId, fix.awayTeamId];

    const [leagueRows, teamRows, predRows, resRows, statsRows, standingRows, h2hRows] =
      await Promise.all([
        db.select().from(leagues).where(eq(leagues.id, fix.leagueId)).limit(1),
        db.select().from(teams).where(inArray(teams.id, pairIds)),
        db
          .select()
          .from(predictions)
          .where(
            and(
              eq(predictions.fixtureId, fix.id),
              inArray(predictions.status, ["published", "void"]),
            ),
          ),
        db.select().from(predictionResults).where(eq(predictionResults.fixtureId, fix.id)),
        db
          .select()
          .from(teamStatsSnapshots)
          .where(
            and(
              eq(teamStatsSnapshots.seasonId, fix.seasonId),
              inArray(teamStatsSnapshots.teamId, pairIds),
            ),
          )
          .orderBy(desc(teamStatsSnapshots.asOfDate)),
        db
          .select()
          .from(standings)
          .where(and(eq(standings.seasonId, fix.seasonId), inArray(standings.teamId, pairIds))),
        db
          .select()
          .from(fixtures)
          .where(
            and(
              eq(fixtures.fixtureStatus, "finished"),
              inArray(fixtures.homeTeamId, pairIds),
              inArray(fixtures.awayTeamId, pairIds),
            ),
          )
          .orderBy(desc(fixtures.kickoffAt))
          .limit(6),
      ]);

    const teamMap = new Map(teamRows.map((t) => [t.id, t]));
    const resByPred = new Map(resRows.map((r) => [r.predictionId, r]));
    const latestStats = new Map<string, (typeof statsRows)[number]>();
    for (const s of statsRows) if (!latestStats.has(s.teamId)) latestStats.set(s.teamId, s);
    const standingMap = new Map(standingRows.map((st) => [st.teamId, st]));
    const lRow = leagueRows[0];
    const lName = lRow?.name ?? "Football";

    const [provRow] = await db
      .select({ name: sportsProviders.name })
      .from(sportsProviders)
      .where(eq(sportsProviders.id, fix.providerId))
      .limit(1);
    const [latestRun] = await db
      .select({ finishedAt: ingestionRuns.finishedAt, startedAt: ingestionRuns.startedAt })
      .from(ingestionRuns)
      .where(
        and(eq(ingestionRuns.providerId, fix.providerId), eq(ingestionRuns.status, "completed")),
      )
      .orderBy(desc(ingestionRuns.startedAt))
      .limit(1);

    const lastIngest = latestRun?.finishedAt ?? latestRun?.startedAt ?? fix.updatedAt;

    const rawHomeStats = latestStats.get(fix.homeTeamId) ?? null;
    const rawAwayStats = latestStats.get(fix.awayTeamId) ?? null;
    const homeTeamExtId = teamMap.get(fix.homeTeamId)?.externalId ?? "";
    const awayTeamExtId = teamMap.get(fix.awayTeamId)?.externalId ?? "";

    const [enrichedHomePlayers, enrichedAwayPlayers] = await Promise.all([
      rawHomeStats?.keyPlayersJson?.length
        ? enrichKeyPlayersWithOfficialPhotos({
            players: rawHomeStats.keyPlayersJson,
            leagueExternalId: lRow?.externalId ?? "",
            leagueName: lName,
            teamExternalId: homeTeamExtId,
            teamName: teamMap.get(fix.homeTeamId)?.name ?? "",
          })
        : Promise.resolve([]),
      rawAwayStats?.keyPlayersJson?.length
        ? enrichKeyPlayersWithOfficialPhotos({
            players: rawAwayStats.keyPlayersJson,
            leagueExternalId: lRow?.externalId ?? "",
            leagueName: lName,
            teamExternalId: awayTeamExtId,
            teamName: teamMap.get(fix.awayTeamId)?.name ?? "",
          })
        : Promise.resolve([]),
    ]);

    const homeStats = rawHomeStats
      ? { ...rawHomeStats, keyPlayersJson: enrichedHomePlayers }
      : null;
    const awayStats = rawAwayStats
      ? { ...rawAwayStats, keyPlayersJson: enrichedAwayPlayers }
      : null;

    const liveTel = getLiveTelemetry(fix.externalId);

    return {
      fixture: {
        id: fix.id,
        slug:
          fix.slug ||
          buildFixtureSlug({
            homeTeamName: teamMap.get(fix.homeTeamId)?.name ?? "Home",
            awayTeamName: teamMap.get(fix.awayTeamId)?.name ?? "Away",
            kickoffAt: fix.kickoffAt,
          }),
        leagueId: fix.leagueId,
        leagueName: lName,
        leagueLogo: lRow?.logoUrl || resolveDefaultLeagueLogo(lRow?.externalId ?? "", lName),
        countryName: lRow?.countryName ?? "",
        kickoffAt: fix.kickoffAt.toISOString(),
        venueName: fix.venueName,
        roundLabel: fix.roundLabel,
        fixtureStatus: fix.fixtureStatus,
        livePhase: liveTel?.livePhase,
        statusDetail: liveTel?.statusDetail ?? null,
        displayClock: liveTel?.displayClock ?? null,
        period: liveTel?.period ?? null,
        providerName: provRow?.name ?? "Sports Data",
        lastIngestedAt: lastIngest ? lastIngest.toISOString() : null,
        homeTeamId: fix.homeTeamId,
        homeTeamName: teamMap.get(fix.homeTeamId)?.name ?? "Home",
        homeTeamLogo: teamMap.get(fix.homeTeamId)?.logoUrl ?? "",
        awayTeamId: fix.awayTeamId,
        awayTeamName: teamMap.get(fix.awayTeamId)?.name ?? "Away",
        awayTeamLogo: teamMap.get(fix.awayTeamId)?.logoUrl ?? "",
        homeGoals: fix.homeGoals,
        awayGoals: fix.awayGoals,
        predictions: predRows.map((p) => mapPredictionCard(p, resByPred.get(p.id))),
      },
      homeStats,
      awayStats,
      homeStanding: standingMap.get(fix.homeTeamId) ?? null,
      awayStanding: standingMap.get(fix.awayTeamId) ?? null,
      headToHead: h2hRows.map((h) => ({
        id: h.id,
        kickoffAt: h.kickoffAt.toISOString(),
        homeTeamName: teamMap.get(h.homeTeamId)?.name ?? "Home",
        homeTeamLogo: teamMap.get(h.homeTeamId)?.logoUrl ?? "",
        awayTeamName: teamMap.get(h.awayTeamId)?.name ?? "Away",
        awayTeamLogo: teamMap.get(h.awayTeamId)?.logoUrl ?? "",
        homeGoals: h.homeGoals,
        awayGoals: h.awayGoals,
      })),
    };
  });
}

export async function getPublicFixtureDetail(fixtureId: string) {
  const statusSnapshot = await withAppDb({ scope: "public_catalog" }, async (db) => {
    const [row] = await db
      .select({
        leagueId: fixtures.leagueId,
        fixtureStatus: fixtures.fixtureStatus,
        kickoffAt: fixtures.kickoffAt,
      })
      .from(fixtures)
      .where(eq(fixtures.id, fixtureId))
      .limit(1);
    return row ?? null;
  });

  if (
    statusSnapshot &&
    isFixtureInActiveWindow({
      fixtureStatus: statusSnapshot.fixtureStatus,
      kickoffAt: statusSnapshot.kickoffAt,
    })
  ) {
    const dayStart = new Date(statusSnapshot.kickoffAt.getTime() - 12 * 3600_000).toISOString();
    const dayEnd = new Date(statusSnapshot.kickoffAt.getTime() + 12 * 3600_000).toISOString();
    await refreshLiveFixturesForLeagueIds({
      leagueIds: [statusSnapshot.leagueId],
      fromDateIso: dayStart,
      toDateIso: dayEnd,
    });
    return queryPublicFixtureDetailUncached(fixtureId);
  }

  return withCatalogCache(
    () => queryPublicFixtureDetailUncached(fixtureId),
    ["ai-fixture-detail-v5", fixtureId],
    [PUBLIC_CATALOG_CACHE_TAGS.predictions],
  )();
}

export async function resolveFixtureSlugById(fixtureId: string): Promise<string | null> {
  return withAppDb({ scope: "public_catalog" }, async (db) => {
    const [fix] = await db
      .select({
        slug: fixtures.slug,
        homeTeamId: fixtures.homeTeamId,
        awayTeamId: fixtures.awayTeamId,
        kickoffAt: fixtures.kickoffAt,
      })
      .from(fixtures)
      .where(eq(fixtures.id, fixtureId))
      .limit(1);
    if (!fix) return null;
    if (fix.slug) return fix.slug;

    const teamRows = await db
      .select({ id: teams.id, name: teams.name })
      .from(teams)
      .where(inArray(teams.id, [fix.homeTeamId, fix.awayTeamId]));
    const byId = new Map(teamRows.map((t) => [t.id, t.name]));
    return buildFixtureSlug({
      homeTeamName: byId.get(fix.homeTeamId) ?? "Home",
      awayTeamName: byId.get(fix.awayTeamId) ?? "Away",
      kickoffAt: fix.kickoffAt,
    });
  });
}

export async function getPublicFixtureDetailBySlug(slug: string) {
  const fixtureId = await withAppDb({ scope: "public_catalog" }, async (db) => {
    const [row] = await db
      .select({ id: fixtures.id })
      .from(fixtures)
      .where(eq(fixtures.slug, slug))
      .limit(1);
    return row?.id ?? null;
  });
  if (!fixtureId) return null;
  return getPublicFixtureDetail(fixtureId);
}

export async function listSitemapFixtures(): Promise<Array<{ slug: string; updatedAt: Date }>> {
  const now = new Date();
  const from = new Date(now.getTime() - 7 * 24 * 3600_000);
  const to = new Date(now.getTime() + 7 * 24 * 3600_000);

  return withAppDb({ scope: "public_catalog" }, async (db) => {
    const rows = await db
      .select({
        slug: fixtures.slug,
        homeTeamId: fixtures.homeTeamId,
        awayTeamId: fixtures.awayTeamId,
        kickoffAt: fixtures.kickoffAt,
        updatedAt: fixtures.updatedAt,
      })
      .from(fixtures)
      .where(and(gte(fixtures.kickoffAt, from), lte(fixtures.kickoffAt, to)))
      .orderBy(desc(fixtures.kickoffAt))
      .limit(300);

    if (rows.length === 0) return [];
    const teamIds = Array.from(new Set(rows.flatMap((r) => [r.homeTeamId, r.awayTeamId])));
    const teamRows = await db
      .select({ id: teams.id, name: teams.name })
      .from(teams)
      .where(inArray(teams.id, teamIds));
    const teamMap = new Map(teamRows.map((t) => [t.id, t.name]));

    const seen = new Set<string>();
    const results: Array<{ slug: string; updatedAt: Date }> = [];
    for (const r of rows) {
      const slug =
        r.slug ||
        buildFixtureSlug({
          homeTeamName: teamMap.get(r.homeTeamId) ?? "Home",
          awayTeamName: teamMap.get(r.awayTeamId) ?? "Away",
          kickoffAt: r.kickoffAt,
        });
      if (!slug || seen.has(slug)) continue;
      seen.add(slug);
      results.push({ slug, updatedAt: r.updatedAt });
    }
    return results;
  });
}
