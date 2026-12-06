import { isValidTimeZone, todayInTimeZone } from "../dates"
import { isUniqueViolation } from "../prisma-errors"
import { isReminderDue } from "./schedule"

export interface ReminderProfileRow {
  id: string
  timezone: string
  reminderHour: number
  user: {
    email: string
    name: string | null
    banned: boolean | null
  }
}

export interface ReminderSweepDb {
  userProfile: {
    findMany(args: {
      where: { remindersEnabled: boolean }
      select: {
        id: true
        timezone: true
        reminderHour: true
        user: { select: { email: true; name: true; banned: true } }
      }
    }): Promise<ReminderProfileRow[]>
  }
  moodEntry: {
    findFirst(args: {
      where: { userId: string; localDate: string }
      select: { id: true }
    }): Promise<{ id: string } | null>
  }
  reminderDelivery: {
    create(args: { data: { userId: string; localDate: string } }): Promise<unknown>
    deleteMany(args: { where: { userId: string; localDate: string } }): Promise<unknown>
  }
}

export type SendReminder = (args: {
  email: string
  name: string | null
  localDate: string
}) => Promise<void>

/**
 * Claim-then-send. The unique (userId, localDate) row is the only
 * cross-process guarantee that a reminder goes out at most once per day.
 */
export async function runReminderSweep({
  db,
  send,
  now,
}: {
  db: ReminderSweepDb
  send: SendReminder
  now: Date
}): Promise<void> {
  const profiles = await db.userProfile.findMany({
    where: { remindersEnabled: true },
    select: {
      id: true,
      timezone: true,
      reminderHour: true,
      user: { select: { email: true, name: true, banned: true } },
    },
  })

  for (const profile of profiles) {
    try {
      if (profile.user.banned) continue
      if (!isValidTimeZone(profile.timezone)) continue
      if (
        !isReminderDue({
          now,
          timeZone: profile.timezone,
          reminderHour: profile.reminderHour,
        })
      ) {
        continue
      }

      const localDate = todayInTimeZone(profile.timezone, now)

      const existing = await db.moodEntry.findFirst({
        where: { userId: profile.id, localDate },
        select: { id: true },
      })
      if (existing) continue

      try {
        await db.reminderDelivery.create({
          data: { userId: profile.id, localDate },
        })
      } catch (error) {
        if (isUniqueViolation(error)) continue
        throw error
      }

      try {
        await send({
          email: profile.user.email,
          name: profile.user.name,
          localDate,
        })
      } catch {
        await db.reminderDelivery.deleteMany({
          where: { userId: profile.id, localDate },
        })
        console.error("Reminder delivery failed", {
          userId: profile.id,
          localDate,
        })
      }
    } catch {
      console.error("Reminder sweep failed for user", { userId: profile.id })
    }
  }
}
