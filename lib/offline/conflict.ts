import type { OutboxItem } from "./types"

type ComparableMood = {
  localDate?: string | null
  category?: string | null
  moodIndex?: number | null
  intensity?: number | null
  activities?: string[] | null
  weather?: string | null
  sleepHours?: number | null
  sleepQuality?: string | null
  energyLevel?: number | null
  stressLevel?: number | null
  reflection1?: string | null
  reflection2?: string | null
  reflection3?: string | null
  reflection4?: string | null
}

// null, undefined and missing are all the same "empty" value; ids/timestamps are ignored.
function normalize(entry: ComparableMood) {
  return {
    localDate: entry.localDate ?? null,
    category: entry.category ?? null,
    moodIndex: entry.moodIndex ?? null,
    intensity: entry.intensity ?? null,
    activities: [...(entry.activities ?? [])].sort(),
    weather: entry.weather ?? null,
    sleepHours: entry.sleepHours ?? null,
    sleepQuality: entry.sleepQuality ?? null,
    energyLevel: entry.energyLevel ?? null,
    stressLevel: entry.stressLevel ?? null,
    reflection1: entry.reflection1 ?? null,
    reflection2: entry.reflection2 ?? null,
    reflection3: entry.reflection3 ?? null,
    reflection4: entry.reflection4 ?? null,
  }
}

export function isSameMoodPayload(entry: ComparableMood, payload: ComparableMood): boolean {
  return JSON.stringify(normalize(entry)) === JSON.stringify(normalize(payload))
}

export type ConflictAction = "replace" | "keep" | "discard"

export type ConflictResolution =
  | { op: "update"; existingId: string }
  | { op: "prefill" }
  | { op: "create"; newMutationId: true }
  | { op: "delete" }

export function planConflictResolution(
  action: ConflictAction,
  item: Pick<OutboxItem, "conflict">
): ConflictResolution {
  if (action === "discard") return { op: "delete" }
  if (action === "keep") return { op: "create", newMutationId: true }
  const existingId = item.conflict?.existingId
  // Never target an update we cannot name; validation conflicts prefill the wizard instead.
  return existingId ? { op: "update", existingId } : { op: "prefill" }
}
