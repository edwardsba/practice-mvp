import { eq } from "drizzle-orm"

import { assessmentAccessLinks } from "@/db/schema"
import { db } from "@/lib/db"

export function isAccessLinkSubmittable(accessStatus: string, expiresAt: Date) {
  return accessStatus === "active" && expiresAt.getTime() > Date.now()
}

export async function isLastInBatteryChain(
  accessLinkId: string
): Promise<boolean> {
  const [link] = await db
    .select({ nextAccessLinkId: assessmentAccessLinks.nextAccessLinkId })
    .from(assessmentAccessLinks)
    .where(eq(assessmentAccessLinks.assessmentAccessLinkId, accessLinkId))
    .limit(1)

  if (link?.nextAccessLinkId) {
    return false
  }

  const [previous] = await db
    .select({ assessmentAccessLinkId: assessmentAccessLinks.assessmentAccessLinkId })
    .from(assessmentAccessLinks)
    .where(eq(assessmentAccessLinks.nextAccessLinkId, accessLinkId))
    .limit(1)

  return Boolean(previous)
}

export async function markBatteryInProgress(firstAccessLinkId: string) {
  const { batteryInstances } = await import("@/db/schema")

  await db
    .update(batteryInstances)
    .set({ status: "in_progress", updatedAt: new Date() })
    .where(eq(batteryInstances.firstLinkId, firstAccessLinkId))
}

export async function completeBatteryIfLastLink(
  accessLinkId: string,
  clientId: string,
  practiceId: string
): Promise<boolean> {
  const { completeBatteryIfLastLink: completeBattery } =
    await import("@/lib/assessments/battery")
  return completeBattery(accessLinkId, clientId, practiceId)
}
