/**
 * Month and year answers. New answers are YYYY-MM.
 * Older Intake answers were typed as MM/YYYY and are still read.
 */
export function monthYearStored(value: string): string {
  const text = value.trim()
  const yearMonth = /^(\d{4})-(\d{2})$/.exec(text)
  if (yearMonth) {
    const month = Number(yearMonth[2])
    if (month < 1 || month > 12) return ""
    return `${yearMonth[1]}-${yearMonth[2]}`
  }
  const monthYear = /^(\d{2})\/(\d{4})$/.exec(text)
  if (!monthYear) return ""
  const month = Number(monthYear[1])
  if (month < 1 || month > 12) return ""
  return `${monthYear[2]}-${monthYear[1]}`
}
