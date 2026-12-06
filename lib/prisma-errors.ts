/**
 * Structural P2002 check so tests can import this without constructing a Prisma
 * client (which would require DATABASE_URL).
 */
export function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    (error as { code?: unknown }).code === "P2002"
  )
}
