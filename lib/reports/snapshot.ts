import type {
  BackgroundReportOmission,
  BackgroundReportSource,
} from "@/lib/reports/generate-background-report"
import type { LetterBodyDoc } from "@/lib/reports/letter-body-types"
import { isLetterBodyDoc } from "@/lib/reports/letter-body-types"
import type { SuicideAttemptRecord } from "@/lib/treatment-plans/types"

export type ReportResultRow = {
  assessmentResultId: string
  date: string
  score: number | null
  maxScore?: number | null
  severity: string | null
  functionalImpairmentLabel?: string | null
  acuteRiskRating?: string | null
  recentPositive?: boolean
  currentPositive?: boolean
}

export type BtpReportTargetRow = {
  target: string
  score: number
  maxScore?: number | null
  ratingLabel: string
}

export type BtpReportResultRow = {
  assessmentResultId: string
  date: string
  targets: BtpReportTargetRow[]
}

/** Per-field MSE selection for Progress Report aggregation (suicidality excluded). */
export type MseReportFieldValue = {
  value: string
  isBaseline: boolean
}

export type MseReportResultRow = {
  date: string
  fields: Partial<Record<string, MseReportFieldValue>>
}

export type ReportRecipient = {
  type: "referrer" | "client" | "none"
  name: string | null
  title: string | null
  firstName: string | null
  lastName: string | null
  organisationName: string | null
  streetAddress: string | null
  postalAddress: string | null
} | null

export type ReportFundingApproval = {
  approvalTypeName: string
  startDate: string | null
  appointmentsApproved: number | null
  appointmentsAttended: number
  requirementLabel: string | null
} | null

export type ReportSnapshot = {
  reportTitle: string
  templateKey: string
  generatedAt: string
  reportDate: string
  client: {
    firstName: string
    lastName: string
    preferredName?: string | null
    dateOfBirth: string | null
  }
  practitioner: {
    title: string | null
    fullName: string
    displayName: string
    signatureDataUrl: string | null
  }
  practice: {
    practiceName: string
    practiceAddress: string | null
  }
  recipient: ReportRecipient
  fundingApproval: ReportFundingApproval
  dateRangeStart: string
  dateRangeEnd: string
  phq9Results: ReportResultRow[]
  gad7Results: ReportResultRow[]
  asqResults: ReportResultRow[]
  mseResults: MseReportResultRow[]
  assistResults: ReportResultRow[]
  btpResults: BtpReportResultRow[]
  /** @deprecated Legacy snapshots used a single results array */
  results?: ReportResultRow[]
  clinicalSummaryText: string | null
  recommendationsText: string | null
  letterBodyJson: LetterBodyDoc | null
  therapeuticTarget: string | null
  behaviouralTargets: string[]
  assistEnabled: boolean
  suicideAttempts: SuicideAttemptRecord[]
  crisisPlanDate: string | null
  selectedAppointmentIds?: string[]
  /** Frozen inputs the Background report was written from. */
  background?: BackgroundReportSource | null
  /** Gaps the generator left out of that letter. */
  backgroundOmissions?: BackgroundReportOmission[]
}

export function getPhq9ResultsFromSnapshot(snapshot: ReportSnapshot): ReportResultRow[] {
  if (snapshot.phq9Results?.length) return snapshot.phq9Results
  return snapshot.results ?? []
}

export function getGad7ResultsFromSnapshot(snapshot: ReportSnapshot): ReportResultRow[] {
  return snapshot.gad7Results ?? []
}

export function getAsqResultsFromSnapshot(snapshot: ReportSnapshot): ReportResultRow[] {
  return snapshot.asqResults ?? []
}

export function getMseResultsFromSnapshot(snapshot: ReportSnapshot): MseReportResultRow[] {
  return snapshot.mseResults ?? []
}

export function getAssistResultsFromSnapshot(snapshot: ReportSnapshot): ReportResultRow[] {
  return snapshot.assistResults ?? []
}

export function getBtpResultsFromSnapshot(snapshot: ReportSnapshot): BtpReportResultRow[] {
  return snapshot.btpResults ?? []
}

export const REPORT_TITLE = "Progress Report"

/** Report list display: prefer the stored report type name, fall back to legacy label. */
export function formatReportType(reportTypeName: string | null | undefined): string {
  return reportTypeName?.trim() || REPORT_TITLE
}

/** @deprecated Title now comes from the selected report type name. Kept for callers that pass nothing. */
export function resolveReportTitle(reportTitle?: string | null): string {
  return reportTitle?.trim() || REPORT_TITLE
}

export function resolveReportType(
  phq9Count: number,
  gad7Count: number
): string {
  if (phq9Count > 0 && gad7Count > 0) return "combined_progress"
  if (gad7Count > 0) return "gad7_progress"
  return "phq9_progress"
}

export function parseReportSnapshot(value: unknown): ReportSnapshot | null {
  if (!value || typeof value !== "object") return null
  const raw = value as ReportSnapshot
  if (!raw.client || !raw.practice) {
    return null
  }

  const phq9Results = getPhq9ResultsFromSnapshot(raw)
  const gad7Results = getGad7ResultsFromSnapshot(raw)
  const asqResults = getAsqResultsFromSnapshot(raw)
  const mseResults = getMseResultsFromSnapshot(raw)
  const assistResults = getAssistResultsFromSnapshot(raw)
  const btpResults = getBtpResultsFromSnapshot(raw)

  return {
    ...raw,
    reportTitle: raw.reportTitle?.trim() || REPORT_TITLE,
    templateKey: raw.templateKey?.trim() || "progress_report",
    reportDate:
      raw.reportDate?.trim() ||
      raw.dateRangeEnd?.trim() ||
      (raw.generatedAt ? raw.generatedAt.slice(0, 10) : ""),
    practice: {
      practiceName: raw.practice.practiceName,
      practiceAddress: raw.practice.practiceAddress ?? null,
    },
    recipient: raw.recipient
      ? {
          ...raw.recipient,
          title: raw.recipient.title ?? null,
          firstName: raw.recipient.firstName ?? null,
          lastName: raw.recipient.lastName ?? null,
        }
      : null,
    fundingApproval: raw.fundingApproval ?? null,
    practitioner: {
      ...raw.practitioner,
      displayName: raw.practitioner.displayName ?? raw.practitioner.fullName,
      signatureDataUrl: raw.practitioner.signatureDataUrl ?? null,
    },
    phq9Results,
    gad7Results,
    asqResults,
    mseResults,
    assistResults,
    btpResults,
    therapeuticTarget: raw.therapeuticTarget ?? null,
    behaviouralTargets: raw.behaviouralTargets ?? [],
    assistEnabled: raw.assistEnabled ?? false,
    suicideAttempts: raw.suicideAttempts ?? [],
    crisisPlanDate: raw.crisisPlanDate ?? null,
    letterBodyJson: isLetterBodyDoc(raw.letterBodyJson) ? raw.letterBodyJson : null,
    selectedAppointmentIds: raw.selectedAppointmentIds ?? [],
    background: parseBackgroundSource(raw.background),
    backgroundOmissions: parseBackgroundOmissions(raw.backgroundOmissions),
  }
}

function parseBackgroundSource(value: unknown): BackgroundReportSource | null {
  if (!value || typeof value !== "object") return null
  const source = value as BackgroundReportSource
  if (!source.data || typeof source.clientFirstName !== "string") return null
  return source
}

function parseBackgroundOmissions(value: unknown): BackgroundReportOmission[] {
  if (!Array.isArray(value)) return []
  return value.filter(
    (item): item is BackgroundReportOmission =>
      Boolean(item) &&
      typeof item === "object" &&
      typeof (item as BackgroundReportOmission).id === "string" &&
      typeof (item as BackgroundReportOmission).message === "string" &&
      typeof (item as BackgroundReportOmission).target === "string"
  )
}
