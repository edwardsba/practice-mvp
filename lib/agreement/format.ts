import { practiceDayOf } from "@/lib/dates/practice-time"

export function agreementPdfFilename(
  versionNumber: number,
  acceptedAt: Date
): string {
  return `Client agreement v${versionNumber} accepted ${practiceDayOf(acceptedAt)}.pdf`
}
