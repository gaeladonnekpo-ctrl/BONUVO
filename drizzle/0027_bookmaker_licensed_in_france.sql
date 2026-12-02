ALTER TABLE "bookmakers" ADD COLUMN IF NOT EXISTS "licensed_in_france" boolean DEFAULT false NOT NULL;
