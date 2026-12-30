import { formatDate } from "@/lib/dates/format"
import type { DocumentSection } from "@/lib/documents/sections"
import type { ReportSnapshot } from "@/lib/reports/snapshot"
import { resolveTemplateKey } from "@/lib/reports/templates"
import { reportScoreTables } from "@/lib/score-table/report-score-tables"
import { professionalName } from "@/lib/client-background/professionals"

/** Every heading and label of a report: its page and its PDF (DP-13). */
export const REPORT_WORDS = {
  reportDate: "Report date",
  approvalType: "Approval type",
  approvalDate: "Approval date",
  progress: "Progress",
  period: "Reporting period",
  assessmentData: "Assessment data",
  planProgress: "Treatment plan progress",
} as const

/** An address as the lines of a letter. */
const addressLines = (address: string | null | undefined): string[] =>
  (address ?? "")
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean)

/** Who a report is from. */
export const practiceLines = ({ practice }: ReportSnapshot): string[] => [
  practice.practiceName,
  ...addressLines(practice.practiceAddress),
]

/** Who a report is written to, or nothing when it isn't written to anyone. */
export function recipientLines({ recipient }: ReportSnapshot): string[] {
  if (!recipient || recipient.type === "none") return []
  const name =
    professionalName(recipient) ||
    recipient.name
  return [
    ...(name ? [name] : []),
    ...(recipient.organisationName ? [recipient.organisationName] : []),
    ...addressLines(recipient.streetAddress),
    ...(recipient.postalAddress !== recipient.streetAddress
      ? addressLines(recipient.postalAddress)
      : []),
  ]
}

/**
 * What the report covers: the funding approval, or the dates. A background
 * report has neither, and an acknowledgement covers no dates.
 */
export function reportDetails(snapshot: ReportSnapshot): { label: string; value: string }[] {
  const words = REPORT_WORDS
  const templateKey = resolveTemplateKey(snapshot.templateKey)
  if (templateKey === "background_report") return []
  const approval = snapshot.fundingApproval
  if (approval) {
    return [
      { label: words.approvalType, value: approval.approvalTypeName },
      ...(approval.startDate
        ? [{ label: words.approvalDate, value: formatDate(approval.startDate) }]
        : []),
      {
        label: words.progress,
        value: `${approval.appointmentsAttended} of ${approval.appointmentsApproved ?? "?"} appointments attended`,
      },
    ]
  }
  if (templateKey === "progress_report" && snapshot.dateRangeStart && snapshot.dateRangeEnd) {
    return [
      {
        label: words.period,
        value: `${formatDate(snapshot.dateRangeStart)} – ${formatDate(snapshot.dateRangeEnd)}`,
      },
    ]
  }
  return []
}

/** The practitioner's name as it is signed. fullName already holds the title. */
export const signatureLines = ({ practitioner }: ReportSnapshot): string[] =>
  practitioner.fullName
    .split(/\r\n|\r|\n/)
    .map((line) => line.trim())
    .filter(Boolean)

/**
 * The results after a progress report's letter. A table with nothing in it is left out, unless the
 * report is still being made and `withEmpty` asks to see that nothing was found.
 */
export function reportResultSections(
  snapshot: ReportSnapshot,
  withEmpty = false
): DocumentSection[] {
  if (resolveTemplateKey(snapshot.templateKey) !== "progress_report") return []
  const { mood, asq, btp, btpEmpty } = reportScoreTables(snapshot)
  const scores = [...mood, asq].filter((table) => withEmpty || table.rows.length > 0)
  return [
    ...(scores.length > 0
      ? [
          {
            title: REPORT_WORDS.assessmentData,
            blocks: scores.map((table) => ({ kind: "table" as const, table })),
          },
        ]
      : []),
    ...(btp.length > 0 || withEmpty
      ? [
          {
            title: REPORT_WORDS.planProgress,
            blocks:
              btp.length > 0
                ? btp.map((table) => ({ kind: "table" as const, table }))
                : [{ kind: "list" as const, items: [], empty: btpEmpty }],
          },
        ]
      : []),
  ]
}
