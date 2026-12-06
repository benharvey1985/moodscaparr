#!/bin/sh
set -euo pipefail

echo "=== Moodscaparr Entrypoint ==="

echo "Running database migrations..."
# Pre-create additive unique indexes that Prisma would otherwise refuse to add
# on an existing database without --accept-data-loss. Idempotent.
echo "Ensuring client-mutation unique index..."
if ! npx prisma db execute --file prisma/sql/moodentry-clientmutation-unique.sql; then
  echo "Client-mutation index setup failed" >&2
  exit 1
fi

# No --accept-data-loss: destructive changes must be resolved deliberately.
if ! npx prisma db push; then
  echo "Migration failed" >&2
  exit 1
fi

# Multiple entries per local day are allowed. Remove the legacy partial unique
# index after every push so a re-run cannot restore the one-entry-per-day rule.
echo "Removing legacy one-entry-per-day index (duplicates now allowed)..."
if ! npx prisma db execute --file prisma/sql/moodentry-localdate-index-remove.sql; then
  echo "Legacy index drop failed. Deploys must not continue with an unknown index state." >&2
  exit 1
fi
echo "Migrations complete."

echo "Starting application server..."
exec node server.js
