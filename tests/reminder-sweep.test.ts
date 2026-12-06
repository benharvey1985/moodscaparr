import test from "node:test"
import assert from "node:assert/strict"
import {
  runReminderSweep,
  type ReminderProfileRow,
  type ReminderSweepDb,
} from "../lib/reminders/sweep"

const NOW = new Date("2026-01-01T12:00:00.000Z")

function makeProfile(overrides: Partial<ReminderProfileRow> = {}): ReminderProfileRow {
  return {
    id: "user-1",
    timezone: "UTC",
    reminderHour: 0,
    user: { email: "one@example.com", name: "One", banned: false },
    ...overrides,
  }
}

interface HarnessOptions {
  profiles: ReminderProfileRow[]
  hasEntry?: boolean
  claimError?: unknown
}

function makeHarness({ profiles, hasEntry = false, claimError }: HarnessOptions) {
  const calls = { claims: 0, deletes: 0, entryChecks: 0, sends: 0 }

  const db: ReminderSweepDb = {
    userProfile: {
      findMany: async () => profiles,
    },
    moodEntry: {
      findFirst: async () => {
        calls.entryChecks += 1
        return hasEntry ? { id: "entry-1" } : null
      },
    },
    reminderDelivery: {
      create: async () => {
        calls.claims += 1
        if (claimError) throw claimError
      },
      deleteMany: async () => {
        calls.deletes += 1
      },
    },
  }

  return { db, calls }
}

test("a user below their reminder hour is skipped", async () => {
  const { db, calls } = makeHarness({
    profiles: [makeProfile({ reminderHour: 18 })],
  })
  let sent = 0

  await runReminderSweep({
    db,
    send: async () => {
      sent += 1
    },
    now: NOW,
  })

  assert.equal(sent, 0)
  assert.equal(calls.claims, 0)
})

test("a user who already logged today is skipped", async () => {
  const { db, calls } = makeHarness({ profiles: [makeProfile()], hasEntry: true })
  let sent = 0

  await runReminderSweep({
    db,
    send: async () => {
      sent += 1
    },
    now: NOW,
  })

  assert.equal(calls.entryChecks, 1)
  assert.equal(calls.claims, 0)
  assert.equal(sent, 0)
})

test("banned users and invalid timezones are skipped before any query", async () => {
  const { db, calls } = makeHarness({
    profiles: [
      makeProfile({ user: { email: "banned@example.com", name: "Banned", banned: true } }),
      makeProfile({ id: "user-2", timezone: "Not/A_Timezone" }),
    ],
  })
  let sent = 0

  await runReminderSweep({
    db,
    send: async () => {
      sent += 1
    },
    now: NOW,
  })

  assert.equal(calls.entryChecks, 0)
  assert.equal(sent, 0)
})

test("the delivery claim is written before the email is sent", async () => {
  const { db, calls } = makeHarness({ profiles: [makeProfile()] })
  let claimedBeforeSend = false

  await runReminderSweep({
    db,
    send: async () => {
      claimedBeforeSend = calls.claims === 1
    },
    now: NOW,
  })

  assert.equal(claimedBeforeSend, true)
})

test("a duplicate claim (P2002) skips sending", async () => {
  const { db, calls } = makeHarness({
    profiles: [makeProfile()],
    claimError: Object.assign(new Error("duplicate"), { code: "P2002" }),
  })
  let sent = 0

  await runReminderSweep({
    db,
    send: async () => {
      sent += 1
    },
    now: NOW,
  })

  assert.equal(sent, 0)
  assert.equal(calls.deletes, 0)
})

test("a failed send releases the claim so a later tick can retry", async () => {
  const { db, calls } = makeHarness({ profiles: [makeProfile()] })
  const originalError = console.error
  const logged: unknown[][] = []
  console.error = (...args: unknown[]) => {
    logged.push(args)
  }

  try {
    await runReminderSweep({
      db,
      send: async () => {
        throw new Error("provider down")
      },
      now: NOW,
    })
  } finally {
    console.error = originalError
  }

  assert.equal(calls.claims, 1)
  assert.equal(calls.deletes, 1)
  assert.equal(logged.length, 1)

  const payload = logged[0]?.[1] as Record<string, unknown>
  assert.deepEqual(Object.keys(payload).sort(), ["localDate", "userId"])
  assert.equal(JSON.stringify(payload).includes("one@example.com"), false)
  assert.equal(JSON.stringify(payload).includes("One"), false)
})

test("one failing user does not stop a later eligible user", async () => {
  const failing = makeProfile()
  const eligible = makeProfile({
    id: "user-2",
    user: { email: "two@example.com", name: "Two", banned: false },
  })
  const { db, calls } = makeHarness({ profiles: [failing, eligible] })
  const originalError = console.error
  console.error = () => {}

  const sentTo: string[] = []
  try {
    await runReminderSweep({
      db,
      send: async ({ email }) => {
        if (email === "one@example.com") throw new Error("provider down")
        sentTo.push(email)
      },
      now: NOW,
    })
  } finally {
    console.error = originalError
  }

  assert.deepEqual(sentTo, ["two@example.com"])
  assert.equal(calls.claims, 2)
  assert.equal(calls.deletes, 1)
})
