import { practiceDayOf, todayDateString } from "@/lib/dates/practice-time"

export function buildTreatmentPlanFilename(
  versionNumber: number,
  /** The day it was finalised. A draft has none yet. */
  finalisedAt: Date | null,
  lastName: string,
  firstName: string
): string {
  const day = finalisedAt ? practiceDayOf(finalisedAt) : todayDateString()
  return `${day}_Confidential_Treatment_Plan_v${versionNumber}_${lastName}_${firstName?.[0] ?? ""}.pdf`
}
