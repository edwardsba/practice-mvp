import { todayDateString } from "@/lib/dates/practice-time"

export function buildTreatmentPlanFilename(
  versionNumber: number,
  lastName: string,
  firstName: string
): string {
  const today = todayDateString()
  return `${today}_Confidential_Treatment_Plan_v${versionNumber}_${lastName}_${firstName?.[0] ?? ""}.pdf`
}
