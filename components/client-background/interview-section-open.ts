export type InterviewOpenPage = "interview"

export function sectionOpenStorageKey(clientId: string, page: InterviewOpenPage): string {
  return `background-interview-sections:${clientId}:${page}`
}

export function readSectionOpenState(clientId: string, page: InterviewOpenPage): Record<string, boolean> {
  try {
    const raw = sessionStorage.getItem(sectionOpenStorageKey(clientId, page))
    if (!raw) return {}
    const parsed = JSON.parse(raw) as unknown
    if (!parsed || typeof parsed !== "object") return {}
    return parsed as Record<string, boolean>
  } catch {
    return {}
  }
}

export function writeSectionOpenState(
  clientId: string,
  page: InterviewOpenPage,
  state: Record<string, boolean>
): void {
  try {
    sessionStorage.setItem(sectionOpenStorageKey(clientId, page), JSON.stringify(state))
  } catch {
    // ignore quota / private mode
  }
}

export function needsBadge(count: number): string {
  return count > 0 ? `Needs ${count}` : "Complete"
}
