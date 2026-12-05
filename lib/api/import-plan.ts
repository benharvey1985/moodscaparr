export type ImportAction = "create" | "skip" | "conflict"

/**
 * Pure import decision matrix. Multiple entries per local day are allowed, so
 * only an existing row with the same id can skip or conflict: another owner or
 * changed content conflicts, identical content skips, everything else creates.
 */
export function decideImportAction(params: {
  entryId?: string
  existingSameId: { userId: string; sameContent: boolean } | null
  userId: string
}): ImportAction {
  const { entryId, existingSameId, userId } = params

  if (entryId && existingSameId) {
    return existingSameId.userId !== userId || !existingSameId.sameContent
      ? "conflict"
      : "skip"
  }

  return "create"
}
