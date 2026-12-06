import { isValidTimeZone } from "../dates"

export function localHourInTimeZone(date: Date, timeZone: string): number {
  if (!isValidTimeZone(timeZone)) {
    throw new RangeError(`Invalid IANA timezone: ${timeZone}`)
  }

  const formatted = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hour: "2-digit",
    hourCycle: "h23",
  }).format(date)

  return Number(formatted)
}

/**
 * Compare hours rather than exact equality: on DST spring-forward the
 * configured hour may not exist, so the next tick (03:00) must still fire.
 */
export function isReminderDue({
  now,
  timeZone,
  reminderHour,
}: {
  now: Date
  timeZone: string
  reminderHour: number
}): boolean {
  if (!Number.isInteger(reminderHour) || reminderHour < 0 || reminderHour > 23) {
    return false
  }

  const localHour = localHourInTimeZone(now, timeZone)
  return localHour >= reminderHour
}
