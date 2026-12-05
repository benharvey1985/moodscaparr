-- Removes the legacy one-entry-per-day partial unique index.
--
-- Safe to run on every container start: it is idempotent, deletes no rows, and
-- rewrites no data. Run it after `prisma db push` so a schema push cannot
-- re-introduce the index.
--
-- Apply with:
--   npx prisma db execute --file prisma/sql/moodentry-localdate-index-remove.sql
DROP INDEX IF EXISTS "MoodEntry_userId_localDate_key";
