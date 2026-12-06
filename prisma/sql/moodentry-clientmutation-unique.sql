-- Idempotent: adds the client-mutation column + unique index before
-- `prisma db push`. On an existing database Prisma refuses to add a unique
-- constraint without --accept-data-loss; applying the same change here makes
-- the push a no-op. Safe for existing rows: `clientMutationId` is NULL for
-- every legacy entry and Postgres treats NULLs as distinct in a unique index.
DO $$
BEGIN
  IF to_regclass('"MoodEntry"') IS NOT NULL THEN
    ALTER TABLE "MoodEntry" ADD COLUMN IF NOT EXISTS "clientMutationId" TEXT;
    CREATE UNIQUE INDEX IF NOT EXISTS "MoodEntry_userId_clientMutationId_key"
      ON "MoodEntry" ("userId", "clientMutationId");
  END IF;
END $$;
