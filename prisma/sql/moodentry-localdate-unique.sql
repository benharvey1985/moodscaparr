-- Prisma cannot express partial (filtered) unique indexes, so this file must be
-- re-applied after any future `prisma db push` or migration that recreates the
-- MoodEntry table indexes.
--
-- Apply with:
--   npx prisma db execute --file prisma/sql/moodentry-localdate-unique.sql
--
-- Pre-check duplicates first:
--   npx tsx scripts/backfill-local-dates.ts --dry-run
CREATE UNIQUE INDEX IF NOT EXISTS "MoodEntry_userId_localDate_key" ON "MoodEntry" ("userId", "localDate") WHERE "localDate" IS NOT NULL;
