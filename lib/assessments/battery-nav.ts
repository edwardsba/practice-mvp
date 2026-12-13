import { eq } from "drizzle-orm"

import { assessmentAccessLinks } from "@/db/schema"
import { db } from "@/lib/db"

export type BatteryNavContext = {
  hasPrevious: boolean
  isFirstInBattery: boolean
  isLastInBattery: boolean
  isBatteryStep: boolean
}

export async function loadBatteryNavContext(
  accessLinkId: string
): Promise<BatteryNavContext> {
  const [accessLink] = await db
    .select({
      assessmentAccessLinkId: assessmentAccessLinks.assessmentAccessLinkId,
      nextAccessLinkId: assessmentAccessLinks.nextAccessLinkId,
    })
    .from(assessmentAccessLinks)
    .where(eq(assessmentAccessLinks.assessmentAccessLinkId, accessLinkId))
    .limit(1)

  if (!accessLink) {
    return {
      hasPrevious: false,
      isFirstInBattery: true,
      isLastInBattery: true,
      isBatteryStep: false,
    }
  }

  const [previousLink] = await db
    .select({
      assessmentAccessLinkId: assessmentAccessLinks.assessmentAccessLinkId,
    })
    .from(assessmentAccessLinks)
    .where(
      eq(
        assessmentAccessLinks.nextAccessLinkId,
        accessLink.assessmentAccessLinkId
      )
    )
    .limit(1)

  const hasPrevious = Boolean(previousLink)
  const hasNext = Boolean(accessLink.nextAccessLinkId)
  const isBatteryStep = hasPrevious || hasNext
  const isFirstInBattery = !hasPrevious
  const isLastInBattery = !hasNext

  return {
    hasPrevious,
    isFirstInBattery,
    isLastInBattery,
    isBatteryStep,
  }
}
