import { practiceDayOf } from "@/lib/dates/practice-time"

export function assessmentDateMatchesSessionDate(
  assessmentDate: Date,
  sessionDate: string
): boolean {
  return practiceDayOf(assessmentDate) === sessionDate
}

export function timestampMatchesSessionDate(
  value: Date,
  sessionDate: string
): boolean {
  return assessmentDateMatchesSessionDate(value, sessionDate)
}
