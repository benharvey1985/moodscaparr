export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return

  const { startReminderSchedulerOnServer } = await import("./lib/reminders/server")
  startReminderSchedulerOnServer()
}
