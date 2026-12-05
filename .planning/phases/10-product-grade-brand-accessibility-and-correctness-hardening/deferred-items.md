# Deferred Items — Phase 10

Out-of-scope issues found while executing a plan. Not fixed by the discovering plan.

## Discovered during 10-04

- `app/api/user/import/route.ts` (working-tree modification from a parallel plan) references `isValidDateOnly` without importing it from `@/lib/dates`. `npm run typecheck` fails with:
  `app/api/user/import/route.ts(104,10): error TS2304: Cannot find name 'isValidDateOnly'.`
  This file is outside 10-04's `files_modified`; the owning plan must add the import.
