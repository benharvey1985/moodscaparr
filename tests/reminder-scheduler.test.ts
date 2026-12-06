import test from "node:test"
import assert from "node:assert/strict"
import {
  startReminderScheduler,
  type ReminderSchedulerDeps,
} from "../lib/reminders/scheduler"

interface HarnessOptions {
  env?: Record<string, string | undefined>
  globalState?: { reminderSchedulerStarted?: boolean }
  sweep?: () => Promise<void>
}

function makeHarness(overrides: HarnessOptions = {}) {
  const intervals: Array<{ callback: () => void; ms: number }> = []
  const cleared: number[] = []
  let infoLogs = 0
  let errorLogs = 0

  const deps: ReminderSchedulerDeps<number> = {
    env: overrides.env ?? { RESEND_API_KEY: "key", EMAIL_FROM: "from@example.com" },
    globalState: overrides.globalState ?? {},
    setIntervalFn: (callback, ms) => {
      intervals.push({ callback, ms })
      return intervals.length
    },
    clearIntervalFn: (handle) => {
      cleared.push(handle)
    },
    sweep: overrides.sweep ?? (async () => {}),
    logger: {
      info: () => {
        infoLogs += 1
      },
      error: () => {
        errorLogs += 1
      },
    },
  }

  return {
    deps,
    intervals,
    cleared,
    get infoLogs() {
      return infoLogs
    },
    get errorLogs() {
      return errorLogs
    },
  }
}

test("a second start does not register a second interval", () => {
  const harness = makeHarness()
  startReminderScheduler(harness.deps)
  startReminderScheduler(harness.deps)

  assert.equal(harness.intervals.length, 1)
})

test("REMINDER_SCHEDULER=off returns early with one info log", () => {
  const harness = makeHarness({ env: { REMINDER_SCHEDULER: "off" } })
  const stop = startReminderScheduler(harness.deps)

  assert.equal(harness.intervals.length, 0)
  assert.equal(harness.infoLogs, 1)
  assert.equal(harness.deps.globalState.reminderSchedulerStarted, undefined)
  stop()
})

test("missing email configuration returns early with one info log", () => {
  const missingKey = makeHarness({ env: { EMAIL_FROM: "from@example.com" } })
  startReminderScheduler(missingKey.deps)
  assert.equal(missingKey.intervals.length, 0)
  assert.equal(missingKey.infoLogs, 1)

  const missingFrom = makeHarness({ env: { RESEND_API_KEY: "key" } })
  startReminderScheduler(missingFrom.deps)
  assert.equal(missingFrom.intervals.length, 0)
  assert.equal(missingFrom.infoLogs, 1)
})

test("overlapping ticks are skipped while a sweep is unresolved", async () => {
  let resolveFirst: () => void = () => {}
  const firstSweep = new Promise<void>((resolve) => {
    resolveFirst = resolve
  })
  let sweeps = 0
  const harness = makeHarness({
    sweep: () => {
      sweeps += 1
      return sweeps === 1 ? firstSweep : Promise.resolve()
    },
  })

  startReminderScheduler(harness.deps)
  const callback = harness.intervals[0].callback

  callback()
  callback()
  assert.equal(sweeps, 1)

  resolveFirst()
  await new Promise((resolve) => setTimeout(resolve, 0))

  callback()
  assert.equal(sweeps, 2)
})

test("the returned stop function clears the interval", () => {
  const harness = makeHarness()
  const stop = startReminderScheduler(harness.deps)

  stop()

  assert.deepEqual(harness.cleared, [1])
})
