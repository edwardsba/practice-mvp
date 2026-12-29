import { and, eq, gte, inArray, lte, ne, or } from "drizzle-orm"

import {
  assessmentDefinitions,
  assessmentInstances,
  assessmentResults,
  sessionNotes,
} from "@/db/schema"
import {
  loadBtpResultsForAppointments,
  loadBtpResultsForDateRange,
} from "@/lib/assessments/btp-results"
import { db } from "@/lib/db"
import { loadMseResultsForAppointments, loadMseResultsForDateRange } from "@/lib/mse/load-report-results"
import {
  getAsqResultsFromSnapshot,
  getAssistResultsFromSnapshot,
  getBtpResultsFromSnapshot,
  getGad7ResultsFromSnapshot,
  getMseResultsFromSnapshot,
  getPhq9ResultsFromSnapshot,
  type ReportSnapshot,
} from "@/lib/reports/snapshot"

/**
 * Results for a progress report's sessions that have arrived or changed since it was
 * finalised (DP-11), one sentence each. The other letters don't list results.
 */
export async function reportLateResults(
  snapshot: ReportSnapshot,
  clientId: string,
  practiceId: string
): Promise<string[]> {
  if (snapshot.templateKey !== "progress_report") return []
  const listed: Record<string, { name: string; rows: { assessmentResultId: string; score?: number | null }[] }> = {
    PHQ9: { name: "PHQ-9", rows: getPhq9ResultsFromSnapshot(snapshot) },
    GAD7: { name: "GAD-7", rows: getGad7ResultsFromSnapshot(snapshot) },
    ASQ: { name: "ASQ", rows: getAsqResultsFromSnapshot(snapshot) },
    ...(snapshot.assistEnabled
      ? { ASSIST: { name: "ASSIST", rows: getAssistResultsFromSnapshot(snapshot) } }
      : {}),
  }

  const appointmentIds = snapshot.selectedAppointmentIds ?? []
  const start = new Date(`${snapshot.dateRangeStart}T00:00:00`)
  const end = new Date(`${snapshot.dateRangeEnd}T23:59:59.999`)
  const inReport =
    appointmentIds.length > 0
      ? // As the report form finds them: the ASQ through its session note, the others directly.
        or(
          and(
            ne(assessmentDefinitions.assessmentCode, "ASQ"),
            inArray(assessmentInstances.appointmentId, appointmentIds)
          ),
          and(
            eq(assessmentDefinitions.assessmentCode, "ASQ"),
            inArray(sessionNotes.appointmentId, appointmentIds)
          )
        )
      : and(gte(assessmentResults.assessmentDate, start), lte(assessmentResults.assessmentDate, end))
  const [now, mse, btp] = await Promise.all([
    db
      .select({
        code: assessmentDefinitions.assessmentCode,
        id: assessmentResults.assessmentResultId,
        score: assessmentResults.score,
      })
      .from(assessmentResults)
      .innerJoin(
        assessmentInstances,
        eq(assessmentInstances.assessmentInstanceId, assessmentResults.assessmentInstanceId)
      )
      .innerJoin(
        assessmentDefinitions,
        eq(assessmentDefinitions.assessmentDefinitionId, assessmentInstances.assessmentDefinitionId)
      )
      .leftJoin(sessionNotes, eq(sessionNotes.sessionNoteId, assessmentInstances.sessionNoteId))
      .where(
        and(
          eq(assessmentResults.clientId, clientId),
          eq(assessmentResults.practiceId, practiceId),
          inArray(assessmentDefinitions.assessmentCode, Object.keys(listed)),
          inReport
        )
      ),
    appointmentIds.length > 0
      ? loadMseResultsForAppointments(clientId, practiceId, appointmentIds)
      : loadMseResultsForDateRange(clientId, practiceId, start, end),
    appointmentIds.length > 0
      ? loadBtpResultsForAppointments(clientId, practiceId, appointmentIds)
      : loadBtpResultsForDateRange(clientId, practiceId, start, end),
  ])

  const changes = Object.entries(listed).flatMap(([code, { name, rows }]) => {
    const before = new Map(rows.map((row) => [row.assessmentResultId, row.score]))
    const found = now.filter((row) => row.code === code)
    if (found.some((row) => !before.has(row.id))) return [`${name}: a result has arrived.`]
    const changed = found.some((row) => {
      const score = before.get(row.id)
      return score !== undefined && score !== row.score
    })
    return changed ? [`${name}: a result has changed.`] : []
  })
  const btpBefore = new Set(getBtpResultsFromSnapshot(snapshot).map((row) => row.assessmentResultId))
  if (btp.some((row) => !btpBefore.has(row.assessmentResultId))) {
    changes.push("BTP: a result has arrived.")
  }
  if (mse.length > getMseResultsFromSnapshot(snapshot).length) {
    changes.push("Mental status examination: a result has arrived.")
  }
  return changes
}
