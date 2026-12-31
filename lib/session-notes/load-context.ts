import { and, desc, eq, inArray } from "drizzle-orm"

import {
  assessmentDefinitions,
  assessmentElements,
  assessmentInstances,
  assessmentResponses,
  assessmentResults,
  crisisPlans,
  practitionerProfiles,
} from "@/db/schema"
import { nicknameOf } from "@/lib/assessments/assessment-names"
import {
  btpRatingLabel,
  parseBtpInstanceElementsJson,
} from "@/lib/assessments/btp"
import {
  formatPractitionerName,
  formatPractitionerPreferredName,
} from "@/lib/practitioner/format"
import {
  GAD7_IMPAIRMENT_ELEMENT_KEY,
  getFunctionalImpairmentLabelForResult,
  PHQ9_IMPAIRMENT_ELEMENT_KEY,
} from "@/lib/assessments/impairment"
import { loadMseSessionNoteSentence } from "@/lib/mse/load-session-note-sentence"
import { getMaxScoreForAssessmentDefinition } from "@/lib/assessments/max-score"
import { db } from "@/lib/db"
import { loadActiveCrisisPlanSummary } from "@/lib/crisis-plans/load"
import { loadActiveTreatmentPlanSummary } from "@/lib/treatment-plans/load"
import { assessmentDateMatchesSessionDate } from "@/lib/session-notes/dates"
import { formatNextAppointmentLine } from "@/lib/session-notes/format"
import { loadNextAppointmentAfterSession } from "@/lib/session-notes/load"
import type { SessionNoteRow } from "@/lib/session-notes/load"

export type SessionNoteBtpTarget = {
  target: string
  score: number
  ratingLabel: string
}

export type SessionNoteAssessmentResult = {
  code: string
  name: string
  assessmentResultId: string | null
  score: number | null
  maxScore: number | null
  severity: string | null
  functionalImpairmentLabel: string | null
}

export type SessionNoteAsqResult = {
  assessmentResultId: string
  assessmentDate: Date
  score: number
  maxScore: number | null
  acuteRiskRating: string | null
} | null

export type SessionNoteMseInstance = {
  assessmentInstanceId: string
  assessmentResultId: string | null
  status: string
  submittedAt: Date | null
  sentence: string | null
} | null

export type SessionNoteLrampInstance = {
  assessmentInstanceId: string
  assessmentResultId: string | null
  submittedAt: Date | null
  assessmentDate: Date | null
  summaryLine: string | null
} | null

export type SessionNoteCrisisPlanInfo = {
  crisisPlanId: string
  versionNumber: number
  dateOfPlan: string
  updatedThisSession: boolean
} | null

export type SessionNoteNextAppointment = {
  appointmentId: string
  label: string
} | null

export type SessionNoteViewContext = {
  treatmentPlan: {
    treatmentPlanId: string
    versionNumber: number
    startDate: string
    therapeuticTarget: string | null
  } | null
  btpTargets: SessionNoteBtpTarget[]
  assessments: SessionNoteAssessmentResult[]
  assistResult: SessionNoteAssessmentResult | null
  asqResult: SessionNoteAsqResult
  mseInstance: SessionNoteMseInstance
  lrampInstance: SessionNoteLrampInstance
  crisisPlan: SessionNoteCrisisPlanInfo
  nextAppointment: SessionNoteNextAppointment
  practitionerName: string
  practitionerTitle: string | null
  practitionerDisplayName: string
}

const RESULT_COLUMNS = {
  assessmentResultId: assessmentResults.assessmentResultId,
  assessmentInstanceId: assessmentResults.assessmentInstanceId,
  assessmentDate: assessmentResults.assessmentDate,
  score: assessmentResults.score,
  severity: assessmentResults.severity,
  acuteRiskRating: assessmentResults.acuteRiskRating,
  assessmentDefinitionId: assessmentInstances.assessmentDefinitionId,
  assessmentCode: assessmentDefinitions.assessmentCode,
  nickname: assessmentDefinitions.nickname,
} as const

async function loadResultByAppointment(appointmentId: string, assessmentCode: string) {
  const [row] = await db
    .select(RESULT_COLUMNS)
    .from(assessmentInstances)
    .innerJoin(
      assessmentResults,
      eq(assessmentResults.assessmentInstanceId, assessmentInstances.assessmentInstanceId)
    )
    .innerJoin(
      assessmentDefinitions,
      eq(assessmentInstances.assessmentDefinitionId, assessmentDefinitions.assessmentDefinitionId)
    )
    .where(
      and(
        eq(assessmentInstances.appointmentId, appointmentId),
        eq(assessmentDefinitions.assessmentCode, assessmentCode)
      )
    )
    .orderBy(desc(assessmentResults.assessmentDate))
    .limit(1)

  return row ?? null
}

/** A draft of a newer version shows the results of the note it corrects, and its own (DP-11). */
const notesWithResults = (note: SessionNoteRow) =>
  note.status === "draft" && note.previousVersionId
    ? [note.sessionNoteId, note.previousVersionId]
    : [note.sessionNoteId]

async function loadResultBySessionNote(note: SessionNoteRow, assessmentCode: string) {
  const [row] = await db
    .select(RESULT_COLUMNS)
    .from(assessmentInstances)
    .innerJoin(
      assessmentResults,
      eq(assessmentResults.assessmentInstanceId, assessmentInstances.assessmentInstanceId)
    )
    .innerJoin(
      assessmentDefinitions,
      eq(assessmentInstances.assessmentDefinitionId, assessmentDefinitions.assessmentDefinitionId)
    )
    .where(
      and(
        inArray(assessmentInstances.sessionNoteId, notesWithResults(note)),
        eq(assessmentDefinitions.assessmentCode, assessmentCode)
      )
    )
    .orderBy(desc(assessmentResults.assessmentDate))
    .limit(1)

  return row ?? null
}

async function buildAssessmentResult(
  row: Awaited<ReturnType<typeof loadResultByAppointment>>,
  impairmentElementKey?: string
): Promise<SessionNoteAssessmentResult> {
  if (!row) {
    return {
      code: "",
      name: "",
      assessmentResultId: null,
      score: null,
      maxScore: null,
      severity: null,
      functionalImpairmentLabel: null,
    }
  }

  const maxScore = await getMaxScoreForAssessmentDefinition(
    row.assessmentDefinitionId
  )

  const functionalImpairmentLabel = impairmentElementKey
    ? await getFunctionalImpairmentLabelForResult(
        row.assessmentInstanceId,
        impairmentElementKey
      )
    : null

  return {
    code: row.assessmentCode,
    name: nicknameOf(row),
    assessmentResultId: row.assessmentResultId,
    score: row.score,
    maxScore,
    severity: row.severity,
    functionalImpairmentLabel,
  }
}

async function loadBtpForSession(
  note: SessionNoteRow
): Promise<SessionNoteBtpTarget[]> {
  if (!note.appointmentId) {
    return []
  }

  const btpResult = await loadResultByAppointment(note.appointmentId, "BTP")

  if (!btpResult) {
    return []
  }

  const [instance] = await db
    .select({
      instanceElementsJson: assessmentInstances.instanceElementsJson,
    })
    .from(assessmentInstances)
    .where(
      eq(assessmentInstances.assessmentInstanceId, btpResult.assessmentInstanceId)
    )
    .limit(1)

  const instanceElements = parseBtpInstanceElementsJson(
    instance?.instanceElementsJson
  )
  if (!instanceElements?.items.length) {
    return []
  }

  const responseRows = await db
    .select({
      assessmentElementId: assessmentResponses.assessmentElementId,
      scoreValue: assessmentResponses.scoreValue,
    })
    .from(assessmentResponses)
    .where(
      eq(assessmentResponses.assessmentInstanceId, btpResult.assessmentInstanceId)
    )

  const scoreByElementId = new Map(
    responseRows.map((row) => [row.assessmentElementId, row.scoreValue])
  )

  return instanceElements.items
    .sort((a, b) => a.index - b.index)
    .map((item) => {
      const score = scoreByElementId.get(item.elementId) ?? 0
      return {
        target: item.targetText,
        score,
        ratingLabel: btpRatingLabel(score),
      }
    })
}

async function loadAssessmentForSession(
  note: SessionNoteRow,
  code: string,
  impairmentElementKey?: string
): Promise<SessionNoteAssessmentResult> {
  // Sent before the session, or started from the note: the later one counts.
  const [sent, started] = await Promise.all([
    note.appointmentId ? loadResultByAppointment(note.appointmentId, code) : null,
    loadResultBySessionNote(note, code),
  ])
  const row = sent && started ? (sent.assessmentDate > started.assessmentDate ? sent : started) : sent ?? started

  if (!row) {
    const names: Record<string, string> = {
      PHQ9: "PHQ-9",
      GAD7: "GAD-7",
      ASSIST: "ASSIST",
    }
    return {
      code,
      name: names[code] ?? code,
      assessmentResultId: null,
      score: null,
      maxScore: null,
      severity: null,
      functionalImpairmentLabel: null,
    }
  }

  return buildAssessmentResult(row, impairmentElementKey)
}

async function loadAsqForSession(
  note: SessionNoteRow
): Promise<SessionNoteAsqResult> {
  const row = await loadResultBySessionNote(note, "ASQ")

  if (!row) {
    return null
  }

  const maxScore = await getMaxScoreForAssessmentDefinition(
    row.assessmentDefinitionId
  )

  return {
    assessmentResultId: row.assessmentResultId,
    assessmentDate: row.assessmentDate,
    score: row.score ?? 0, // ASQ always produces a real score in practice — this coercion is just to satisfy the now-nullable DB column type, not a real null case for ASQ
    maxScore,
    acuteRiskRating: row.severity,
  }
}

async function loadMseForSession(
  note: SessionNoteRow
): Promise<SessionNoteMseInstance> {
  const [row] = await db
    .select({
      assessmentInstanceId: assessmentInstances.assessmentInstanceId,
      assessmentResultId: assessmentResults.assessmentResultId,
      status: assessmentInstances.status,
      submittedAt: assessmentInstances.submittedAt,
    })
    .from(assessmentInstances)
    .innerJoin(
      assessmentDefinitions,
      eq(
        assessmentInstances.assessmentDefinitionId,
        assessmentDefinitions.assessmentDefinitionId
      )
    )
    .leftJoin(
      assessmentResults,
      eq(
        assessmentResults.assessmentInstanceId,
        assessmentInstances.assessmentInstanceId
      )
    )
    .where(
      and(
        inArray(assessmentInstances.sessionNoteId, notesWithResults(note)),
        eq(assessmentDefinitions.assessmentCode, "mse")
      )
    )
    .orderBy(desc(assessmentInstances.submittedAt))
    .limit(1)

  if (!row) return null

  const sentence = await loadMseSessionNoteSentence(row.assessmentInstanceId)

  return {
    assessmentInstanceId: row.assessmentInstanceId,
    assessmentResultId: row.assessmentResultId ?? null,
    status: row.status,
    submittedAt: row.submittedAt,
    sentence,
  }
}

async function loadLrampForSession(
  note: SessionNoteRow
): Promise<SessionNoteLrampInstance> {
  const [row] = await db
    .select({
      assessmentInstanceId: assessmentInstances.assessmentInstanceId,
      assessmentResultId: assessmentResults.assessmentResultId,
      submittedAt: assessmentInstances.submittedAt,
      assessmentDate: assessmentResults.assessmentDate,
    })
    .from(assessmentInstances)
    .innerJoin(
      assessmentDefinitions,
      eq(
        assessmentInstances.assessmentDefinitionId,
        assessmentDefinitions.assessmentDefinitionId
      )
    )
    .leftJoin(
      assessmentResults,
      eq(
        assessmentResults.assessmentInstanceId,
        assessmentInstances.assessmentInstanceId
      )
    )
    .where(
      and(
        inArray(assessmentInstances.sessionNoteId, notesWithResults(note)),
        eq(assessmentDefinitions.assessmentCode, "LRAMP")
      )
    )
    .orderBy(desc(assessmentInstances.submittedAt))
    .limit(1)

  if (!row) return null

  const { lrampSessionSummaryLine } = await import(
    "@/lib/assessments/lramp-session-summary"
  )
  const { loadFormDefinitionByCode } = await import(
    "@/lib/assessments/load-form-definition"
  )
  const { answersFromResponseRows } = await import(
    "@/lib/assessments/form-rules"
  )

  const definition = await loadFormDefinitionByCode("LRAMP")
  let summaryLine: string | null = null
  if (definition) {
    const responseRows = await db
      .select({
        elementKey: assessmentElements.elementKey,
        responseValue: assessmentResponses.responseValue,
        responseOrder: assessmentResponses.responseOrder,
      })
      .from(assessmentResponses)
      .innerJoin(
        assessmentElements,
        eq(
          assessmentResponses.assessmentElementId,
          assessmentElements.assessmentElementId
        )
      )
      .where(
        eq(
          assessmentResponses.assessmentInstanceId,
          row.assessmentInstanceId
        )
      )

    summaryLine = lrampSessionSummaryLine(
      definition.elements,
      answersFromResponseRows(responseRows)
    )
  }

  return {
    assessmentInstanceId: row.assessmentInstanceId,
    assessmentResultId: row.assessmentResultId ?? null,
    submittedAt: row.submittedAt,
    assessmentDate: row.assessmentDate,
    summaryLine,
  }
}

async function loadCrisisPlanForSession(
  note: SessionNoteRow
): Promise<SessionNoteCrisisPlanInfo> {
  const active = await loadActiveCrisisPlanSummary(note.clientId, note.practiceId)
  if (!active) {
    return null
  }

  const [planRow] = await db
    .select({
      updatedAt: crisisPlans.updatedAt,
      createdAt: crisisPlans.createdAt,
    })
    .from(crisisPlans)
    .where(eq(crisisPlans.crisisPlanId, active.crisisPlanId))
    .limit(1)

  const updatedThisSession =
    !!planRow &&
    (assessmentDateMatchesSessionDate(planRow.updatedAt, note.sessionDate) ||
      assessmentDateMatchesSessionDate(planRow.createdAt, note.sessionDate))

  return {
    crisisPlanId: active.crisisPlanId,
    versionNumber: active.versionNumber,
    dateOfPlan: active.dateOfPlan,
    updatedThisSession,
  }
}

export async function loadSessionNoteViewContext(
  note: SessionNoteRow
): Promise<SessionNoteViewContext> {
  const treatmentPlan = await loadActiveTreatmentPlanSummary(
    note.clientId,
    note.practiceId
  )

  const [practitioner] = await db
    .select({
      firstName: practitionerProfiles.firstName,
      preferredName: practitionerProfiles.preferredName,
      lastName: practitionerProfiles.lastName,
      reportSignature: practitionerProfiles.reportSignature,
      title: practitionerProfiles.title,
    })
    .from(practitionerProfiles)
    .where(
      eq(practitionerProfiles.practitionerProfileId, note.practitionerProfileId)
    )
    .limit(1)

  const [
    phq9,
    gad7,
    assist,
    btpTargets,
    asqResult,
    mseInstance,
    lrampInstance,
    crisisPlan,
    nextAppt,
  ] = await Promise.all([
    loadAssessmentForSession(note, "PHQ9", PHQ9_IMPAIRMENT_ELEMENT_KEY),
    loadAssessmentForSession(note, "GAD7", GAD7_IMPAIRMENT_ELEMENT_KEY),
    loadAssessmentForSession(note, "ASSIST"),
    loadBtpForSession(note),
    loadAsqForSession(note),
    loadMseForSession(note),
    loadLrampForSession(note),
    loadCrisisPlanForSession(note),
    loadNextAppointmentAfterSession(
      note.clientId,
      note.practiceId,
      note.sessionDate,
      note.sessionTime
    ),
  ])

  const assistEnabled = treatmentPlan?.ongoingAssessmentsJson?.assist ?? false

  return {
    treatmentPlan: treatmentPlan
      ? {
          treatmentPlanId: treatmentPlan.treatmentPlanId,
          versionNumber: treatmentPlan.versionNumber,
          startDate: treatmentPlan.startDate ?? "",
          therapeuticTarget: treatmentPlan.therapeuticTarget?.trim() || null,
        }
      : null,
    btpTargets,
    assessments: [phq9, gad7],
    assistResult: assistEnabled ? assist : null,
    asqResult,
    mseInstance,
    lrampInstance,
    crisisPlan,
    nextAppointment: nextAppt
      ? {
          appointmentId: nextAppt.appointmentId,
          label: formatNextAppointmentLine(
            nextAppt.appointmentDate,
            nextAppt.appointmentTime,
            nextAppt.location,
            nextAppt.mode,
            nextAppt.practiceLocationNickname ?? null,
            nextAppt.practiceAddress ?? null,
            nextAppt.practiceName ?? ""
          ),
        }
      : null,
    practitionerName: practitioner ? formatPractitionerName(practitioner) : "",
    practitionerTitle: practitioner?.title ?? null,
    practitionerDisplayName: practitioner
      ? [practitioner.title?.trim(), formatPractitionerPreferredName(practitioner)]
          .filter(Boolean)
          .join(" ")
      : "",
  }
}
