import "server-only"
import { prisma } from "@/lib/prisma"
import { sendReminderEmail } from "@/lib/email"
import { startReminderScheduler } from "./scheduler"
import { runReminderSweep, type ReminderSweepDb } from "./sweep"

const globalForReminderScheduler = globalThis as unknown as {
  reminderSchedulerStarted?: boolean
}

export function startReminderSchedulerOnServer(): () => void {
  return startReminderScheduler({
    env: process.env,
    globalState: globalForReminderScheduler,
    setIntervalFn: setInterval,
    clearIntervalFn: clearInterval,
    sweep: () =>
      runReminderSweep({
        db: prisma as unknown as ReminderSweepDb,
        send: sendReminderEmail,
        now: new Date(),
      }),
    logger: console,
  })
}
