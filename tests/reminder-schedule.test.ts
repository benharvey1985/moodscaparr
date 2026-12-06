import test from "node:test"
import assert from "node:assert/strict"
import { isReminderDue, localHourInTimeZone } from "../lib/reminders/schedule"

test("local hour respects IANA offsets including half-hour zones", () => {
  const instant = new Date("2026-01-01T00:00:00.000Z")
  assert.equal(localHourInTimeZone(instant, "UTC"), 0)
  assert.equal(localHourInTimeZone(instant, "Asia/Kolkata"), 5)
})

test("spring-forward: a skipped reminder hour still fires later that day", () => {
  const beforeJump = new Date("2026-03-08T06:59:00.000Z")
  const afterJump = new Date("2026-03-08T07:00:00.000Z")

  assert.equal(localHourInTimeZone(beforeJump, "America/New_York"), 1)
  assert.equal(localHourInTimeZone(afterJump, "America/New_York"), 3)

  assert.equal(
    isReminderDue({ now: beforeJump, timeZone: "America/New_York", reminderHour: 2 }),
    false
  )
  // 02:00 never exists on this day; 03:00 must satisfy a 02:00 reminder.
  assert.equal(
    isReminderDue({ now: afterJump, timeZone: "America/New_York", reminderHour: 2 }),
    true
  )
})

test("fall-back: the repeated hour is still the same local hour", () => {
  const firstPass = new Date("2026-11-01T05:30:00.000Z")
  const secondPass = new Date("2026-11-01T06:30:00.000Z")

  assert.equal(localHourInTimeZone(firstPass, "America/New_York"), 1)
  assert.equal(localHourInTimeZone(secondPass, "America/New_York"), 1)
  assert.equal(
    isReminderDue({ now: firstPass, timeZone: "America/New_York", reminderHour: 2 }),
    false
  )
  assert.equal(
    isReminderDue({ now: secondPass, timeZone: "America/New_York", reminderHour: 2 }),
    false
  )
})

test("an invalid timezone is refused, not silently treated as UTC", () => {
  assert.throws(
    () => localHourInTimeZone(new Date("2026-01-01T00:00:00.000Z"), "Not/A_Timezone"),
    RangeError
  )
})
