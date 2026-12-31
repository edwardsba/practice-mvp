import { and, desc, eq, gt, inArray, notInArray, or } from "drizzle-orm"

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
import { BATTERY_ASSESSMENT_CODES, type BatteryAssessmentCode } from "@/lib/assessments/battery-codes"
import { formatScore } from "@/lib/assessments/format-score"
import { severalScores } from "@/lib/assessments/several-scores"
import { batteryCodesFromTreatmentPlan } from "@/lib/assessments/battery-defaults"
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
import { PHQ9_THOUGHTS_ELEMENT_KEY } from "@/lib/assessments/impairment-keys"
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

/** Any other questionnaire done for the session, such as a DASS-21 or a PCL-5. */
export type SessionNoteOtherResult = {
  code: string
  name: string
  assessmentResultId: string
  /** "14 / 63", or an assessment's several scores on one line. */
  score: string | null
  severity: string | null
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

/** Which pre-session questionnaires are back, and the one answer that must be seen. */
export type SessionNotePreSession = {
  /** What the treatment plan asks for before a session, in the order it is sent. */
  questionnaires: { code: string; name: string; received: boolean }[]
  /** When the latest of them came in. */
  receivedAt: string | null
  /** The BTP's own result. Its ratings are in `btpTargets`. */
  btp: { assessmentResultId: string; completedAt: string } | null
  /** The answer to PHQ-9 question 9, when it was more than "Not at all". */
  thoughts: string | null
}

export type SessionNoteViewContext = {
  /** Not on a note finalised before the page showed it (31 Dec 2026). */
  preSession?: SessionNotePreSession
  /** As `preSession`. */
  otherResults?: SessionNoteOtherResult[]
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
  row: ResultRow,
  impairmentElementKey?: string
): Promise<SessionNoteAssessmentResult> {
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

type ResultRow = NonNullable<Awaited<ReturnType<typeof loadResultByAppointment>>>

/** This session's result. Sent before it, or started from the note: the later one counts. */
async function resultOfSession(note: SessionNoteRow, code: string): Promise<ResultRow | null> {
  const [sent, started] = await Promise.all([
    note.appointmentId ? loadResultByAppointment(note.appointmentId, code) : null,
    loadResultBySessionNote(note, code),
  ])
  return sent && started ? (sent.assessmentDate > started.assessmentDate ? sent : started) : (sent ?? started)
}

async function btpRatings(assessmentInstanceId: string | undefined): Promise<SessionNoteBtpTarget[]> {
  if (!assessmentInstanceId) return []
  const [[instance], responses] = await Promise.all([
    db
      .select({ instanceElementsJson: assessmentInstances.instanceElementsJson })
      .from(assessmentInstances)
      .where(eq(assessmentInstances.assessmentInstanceId, assessmentInstanceId))
      .limit(1),
    db
      .select({
        assessmentElementId: assessmentResponses.assessmentElementId,
        scoreValue: assessmentResponses.scoreValue,
      })
      .from(assessmentResponses)
      .where(eq(assessmentResponses.assessmentInstanceId, assessmentInstanceId)),
  ])
  const scoreOf = new Map(responses.map((row) => [row.assessmentElementId, row.scoreValue]))
  return (parseBtpInstanceElementsJson(instance?.instanceElementsJson)?.items ?? [])
    .sort((a, b) => a.index - b.index)
    .map((item) => {
      const score = scoreOf.get(item.elementId) ?? 0
      return { target: item.targetText, score, ratingLabel: btpRatingLabel(score) }
    })
}

async function thoughtsAnswer(assessmentInstanceId: string | undefined): Promise<string | null> {
  if (!assessmentInstanceId) return null
  const [answer] = await db
    .select({ score: assessmentResponses.scoreValue })
    .from(assessmentResponses)
    .innerJoin(
      assessmentElements,
      eq(assessmentResponses.assessmentElementId, assessmentElements.assessmentElementId)
    )
    .where(
      and(
        eq(assessmentResponses.assessmentInstanceId, assessmentInstanceId),
        eq(assessmentElements.elementKey, PHQ9_THOUGHTS_ELEMENT_KEY),
        gt(assessmentResponses.scoreValue, 0)
      )
    )
    .limit(1)
  if (!answer) return null
  return (
    (await getFunctionalImpairmentLabelForResult(assessmentInstanceId, PHQ9_THOUGHTS_ELEMENT_KEY)) ??
    String(answer.score)
  )
}

async function loadPreSession(
  plan: Awaited<ReturnType<typeof loadActiveTreatmentPlanSummary>>,
  now: Record<BatteryAssessmentCode, ResultRow | null>
): Promise<SessionNotePreSession> {
  const [names, thoughts] = await Promise.all([
    db
      .select({ code: assessmentDefinitions.assessmentCode, nickname: assessmentDefinitions.nickname })
      .from(assessmentDefinitions)
      .where(inArray(assessmentDefinitions.assessmentCode, [...BATTERY_ASSESSMENT_CODES])),
    thoughtsAnswer(now.PHQ9?.assessmentInstanceId),
  ])
  const nameOf = (code: string) => {
    const row = names.find((item) => item.code === code)
    return row ? nicknameOf(row) : code
  }
  const asked = batteryCodesFromTreatmentPlan(plan?.ongoingAssessmentsJson, plan?.smartGoalItems ?? [])
  const received = asked.flatMap((code) => now[code]?.assessmentDate ?? [])
  return {
    questionnaires: asked.map((code) => ({ code, name: nameOf(code), received: Boolean(now[code]) })),
    receivedAt: received.length > 0 ? new Date(Math.max(...received.map(Number))).toISOString() : null,
    btp: now.BTP && {
      assessmentResultId: now.BTP.assessmentResultId,
      completedAt: now.BTP.assessmentDate.toISOString(),
    },
    thoughts,
  }
}

async function assessmentOf(
  row: ResultRow | null,
  code: string,
  impairmentElementKey?: string
): Promise<SessionNoteAssessmentResult> {
  if (row) return buildAssessmentResult(row, impairmentElementKey)
  const names: Record<string, string> = { PHQ9: "PHQ-9", GAD7: "GAD-7", ASSIST: "ASSIST" }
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

/** They have a place of their own on the note, or are about the session and not the client. */
const HAS_ITS_PLACE = [...BATTERY_ASSESSMENT_CODES, "ASQ", "PSF"]

async function loadOtherResults(note: SessionNoteRow, assistShown: boolean): Promise<SessionNoteOtherResult[]> {
  const started = inArray(assessmentInstances.sessionNoteId, notesWithResults(note))
  const rows = await db
    .select({ ...RESULT_COLUMNS, structuredScore: assessmentResults.structuredScoreJson })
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
        eq(assessmentInstances.clientId, note.clientId),
        eq(assessmentInstances.practiceId, note.practiceId),
        note.appointmentId ? or(eq(assessmentInstances.appointmentId, note.appointmentId), started) : started,
        eq(assessmentDefinitions.template, "questionnaire"),
        notInArray(
          assessmentDefinitions.assessmentCode,
          // An ASSIST the plan doesn't ask for has no row of its own.
          HAS_ITS_PLACE.filter((code) => code !== "ASSIST" || assistShown)
        )
      )
    )
    .orderBy(desc(assessmentResults.assessmentDate))
  const latest = rows.filter((row, index) => rows.findIndex((item) => item.assessmentCode === row.assessmentCode) === index)
  return Promise.all(
    latest.map(async (row) => ({
      code: row.assessmentCode,
      name: nicknameOf(row),
      assessmentResultId: row.assessmentResultId,
      score:
        row.score === null
          ? severalScores(row.assessmentCode, row.structuredScore)
          : formatScore(row.score, await getMaxScoreForAssessmentDefinition(row.assessmentDefinitionId)),
      severity: row.severity,
    }))
  )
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

  const [phq9Now, gad7Now, assistNow, btpNow] = await Promise.all([
    resultOfSession(note, "PHQ9"),
    resultOfSession(note, "GAD7"),
    resultOfSession(note, "ASSIST"),
    resultOfSession(note, "BTP"),
  ])
  const btpTargets = await btpRatings(btpNow?.assessmentInstanceId)
  const assistEnabled = treatmentPlan?.ongoingAssessmentsJson?.assist ?? false

  const [
    phq9,
    gad7,
    assist,
    preSession,
    otherResults,
    asqResult,
    mseInstance,
    lrampInstance,
    crisisPlan,
    nextAppt,
  ] = await Promise.all([
    assessmentOf(phq9Now, "PHQ9", PHQ9_IMPAIRMENT_ELEMENT_KEY),
    assessmentOf(gad7Now, "GAD7", GAD7_IMPAIRMENT_ELEMENT_KEY),
    assessmentOf(assistNow, "ASSIST"),
    loadPreSession(treatmentPlan, { PHQ9: phq9Now, GAD7: gad7Now, ASSIST: assistNow, BTP: btpNow }),
    loadOtherResults(note, assistEnabled),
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

  return {
    preSession,
    otherResults,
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
