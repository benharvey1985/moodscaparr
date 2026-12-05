#!/bin/sh
set -euo pipefail

echo "=== Moodscaparr Entrypoint ==="

echo "Running database migrations..."
# No --accept-data-loss: destructive changes must be resolved deliberately.
if ! npx prisma db push; then
  echo "Migration failed" >&2
  exit 1
fi

# Prisma cannot express partial (filtered) unique indexes, so `db push` drops
# this one. Re-apply it after every push or duplicate local days can recur.
echo "Applying partial unique index (userId, localDate)..."
if ! npx prisma db execute --file prisma/sql/moodentry-localdate-unique.sql; then
  echo "Index creation failed. Duplicate (userId, localDate) rows likely exist." >&2
  echo "Run: npx tsx scripts/backfill-local-dates.ts --dry-run" >&2
  exit 1
fi
echo "Migrations complete."

echo "Starting application server..."
exec node server.js
