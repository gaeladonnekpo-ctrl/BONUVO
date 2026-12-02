ALTER TABLE "fixtures" ADD COLUMN IF NOT EXISTS "slug" text;

UPDATE "fixtures" f
SET "slug" = trim(
  both '-' from regexp_replace(
    lower(
      translate(
        ht."name",
        'ÀÁÂÃÄÅàáâãäåÈÉÊËèéêëÌÍÎÏìíîïÒÓÔÕÖØòóôõöøÙÚÛÜùúûüÇçÑñ',
        'AAAAAAaaaaaaEEEEeeeeIIIIiiiiOOOOOOooooooUUUUuuuuCcNn'
      )
      || '-vs-' ||
      translate(
        at."name",
        'ÀÁÂÃÄÅàáâãäåÈÉÊËèéêëÌÍÎÏìíîïÒÓÔÕÖØòóôõöøÙÚÛÜùúûüÇçÑñ',
        'AAAAAAaaaaaaEEEEeeeeIIIIiiiiOOOOOOooooooUUUUuuuuCcNn'
      )
      || '-' || to_char(f."kickoff_at" AT TIME ZONE 'UTC', 'YYYY-MM-DD')
    ),
    '[^a-z0-9]+',
    '-',
    'g'
  )
)
FROM "teams" ht, "teams" at
WHERE f."home_team_id" = ht."id"
  AND f."away_team_id" = at."id"
  AND (f."slug" IS NULL OR f."slug" = '');

-- Disambiguate rare same-day duplicate matchups before creating unique index
WITH ranked AS (
  SELECT
    "id",
    "slug",
    row_number() OVER (PARTITION BY "slug" ORDER BY "kickoff_at", "id") AS rn
  FROM "fixtures"
  WHERE "slug" IS NOT NULL
)
UPDATE "fixtures" f
SET "slug" = f."slug" || '-' || left(f."id"::text, 8)
FROM ranked r
WHERE f."id" = r."id" AND r.rn > 1;

CREATE UNIQUE INDEX IF NOT EXISTS "fixtures_slug_uidx" ON "fixtures" ("slug");
