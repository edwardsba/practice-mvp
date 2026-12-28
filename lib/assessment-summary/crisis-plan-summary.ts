import { formatDate } from "@/lib/dates/format"

export function buildCrisisPlanSummarySentence(
  clientFirstName: string,
  crisisPlanDate: string | null
): string {
  if (!crisisPlanDate) {
    return `${clientFirstName} does not have a crisis plan in place.`
  }

  return `${clientFirstName} has a crisis plan in place, dated ${formatDate(crisisPlanDate)}.`
}
