export type ImportAction = "create" | "skip" | "conflict"

/**
 * Pure import decision matrix. A row may only be created when no entry already
 * owns the (userId, localDate) day, so legacy exports without ids cannot
 * duplicate a calendar day.
 */
export function decideImportAction(params: {
  entryId?: string
  existingSameId: { userId: string; sameContent: boolean } | null
  existingSameDay: { id: string } | null
  userId: string
}): ImportAction {
  const { entryId, existingSameId, existingSameDay, userId } = params

  if (entryId && existingSameId) {
    return existingSameId.userId !== userId || !existingSameId.sameContent
      ? "conflict"
      : "skip"
  }

  if (existingSameDay) return "conflict"

  return "create"
}
