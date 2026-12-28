import { todayDateString } from "@/lib/dates/practice-time"

export function buildCrisisPlanFilename(
  versionNumber: number,
  lastName: string,
  firstName: string
): string {
  const today = todayDateString()
  return `${today}_Confidential_Crisis_Plan_v${versionNumber}_${lastName}_${firstName?.[0] ?? ""}.pdf`
}
