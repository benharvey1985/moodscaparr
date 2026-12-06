export interface ReminderSchedulerLogger {
  info: (...args: unknown[]) => void
  error: (...args: unknown[]) => void
}

export interface ReminderSchedulerDeps<TTimer = ReturnType<typeof setInterval>> {
  env: Record<string, string | undefined>
  globalState: { reminderSchedulerStarted?: boolean }
  setIntervalFn: (callback: () => void, ms: number) => TTimer
  clearIntervalFn: (handle: TTimer) => void
  sweep: () => Promise<void>
  logger: ReminderSchedulerLogger
}

const INTERVAL_MS = 5 * 60 * 1000

export function startReminderScheduler<TTimer>({
  env,
  globalState,
  setIntervalFn,
  clearIntervalFn,
  sweep,
  logger,
}: ReminderSchedulerDeps<TTimer>): () => void {
  const noop = () => {}

  if (globalState.reminderSchedulerStarted) return noop

  if (env.REMINDER_SCHEDULER === "off") {
    logger.info("Reminder scheduler disabled: REMINDER_SCHEDULER=off")
    return noop
  }

  const missing = ["RESEND_API_KEY", "EMAIL_FROM"].filter((name) => !env[name])
  if (missing.length > 0) {
    logger.info(`Reminder scheduler disabled: missing ${missing.join(", ")}`)
    return noop
  }

  globalState.reminderSchedulerStarted = true
  let running = false

  const handle = setIntervalFn(() => {
    if (running) return
    running = true
    void sweep()
      .catch((error) => logger.error("Reminder sweep failed", error))
      .finally(() => {
        running = false
      })
  }, INTERVAL_MS)

  return () => {
    clearIntervalFn(handle)
  }
}
