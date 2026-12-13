import { and, eq } from "drizzle-orm"

import { batteryInstances } from "@/db/schema"
import { db } from "@/lib/db"

export function isAccessLinkSubmittable(accessStatus: string, expiresAt: Date) {
  return accessStatus === "active" && expiresAt.getTime() > Date.now()
}

export async function completeBatteryIfLastLink(
  accessLinkId: string,
  clientId: string,
  practiceId: string
): Promise<boolean> {
  const [battery] = await db
    .select({ batteryInstanceId: batteryInstances.batteryInstanceId })
    .from(batteryInstances)
    .where(
      and(
        eq(batteryInstances.lastLinkId, accessLinkId),
        eq(batteryInstances.clientId, clientId),
        eq(batteryInstances.practiceId, practiceId)
      )
    )
    .limit(1)

  if (!battery) {
    return false
  }

  await db
    .update(batteryInstances)
    .set({ status: "submitted", updatedAt: new Date() })
    .where(eq(batteryInstances.batteryInstanceId, battery.batteryInstanceId))

  return true
}

export async function markBatteryInProgress(firstAccessLinkId: string) {
  await db
    .update(batteryInstances)
    .set({ status: "in_progress", updatedAt: new Date() })
    .where(eq(batteryInstances.firstLinkId, firstAccessLinkId))
}
