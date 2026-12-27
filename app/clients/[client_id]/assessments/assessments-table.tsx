"use client"

import { useMemo, useState } from "react"

import { SelectField } from "@/components/shared/fields"
import { RecordList } from "@/components/shared/record-list"
import { emptyList } from "@/lib/ui/message-words"

const FILTER_OPTIONS = [
  { value: "all", label: "All" },
  { value: "PHQ9", label: "PHQ-9" },
  { value: "GAD7", label: "GAD-7" },
  { value: "ASSIST", label: "ASSIST" },
  { value: "ASQ", label: "ASQ" },
  { value: "BTP", label: "BTP" },
  { value: "PSF", label: "PSF" },
  { value: "STRESSORS", label: "Stressors" },
] as const

type AssessmentResultRow = {
  assessmentResultId: string
  assessmentDate: Date
  score: number | null
  severity: string | null
  acuteRiskRating: string | null
  assessmentCode: string
  /** Nickname (AT-2). */
  assessmentName: string
  scoreLabel?: string | null
}

function formatDate(value: Date | string) {
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return String(value)
  return date.toLocaleDateString("en-AU", {
    day: "numeric",
    month: "short",
    year: "numeric",
  })
}

function formatScore(result: AssessmentResultRow) {
  if (result.assessmentCode === "BACKGROUND_SR") return "—"
  if (result.scoreLabel) return result.scoreLabel
  if (result.score === null) return "—"
  if (result.assessmentCode === "PSF") {
    return result.score > 0 ? `+${result.score}` : String(result.score)
  }
  return String(result.score)
}

function formatSeverityOrRisk(result: AssessmentResultRow) {
  if (result.assessmentCode === "BACKGROUND_SR") return "—"
  if (result.assessmentCode === "ASQ") {
    return result.severity ?? "—"
  }
  if (result.assessmentCode === "BTP") {
    return "—"
  }
  if (result.assessmentCode === "PSF") {
    return result.severity ?? "—"
  }
  return result.severity ?? "—"
}

export function AssessmentsTable({
  clientId,
  results,
}: {
  clientId: string
  results: AssessmentResultRow[]
}) {
  const [filter, setFilter] = useState<string>("all")

  const filteredResults = useMemo(() => {
    if (filter === "all") return results
    return results.filter((result) => result.assessmentCode === filter)
  }, [filter, results])

  return (
    <div className="space-y-4">
      <div className="max-w-xs">
        <SelectField
          id="assessment_type_filter"
          label="Assessment Type"
          value={filter}
          onChange={setFilter}
        >
          {FILTER_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </SelectField>
      </div>

      <RecordList
        page="/clients/[client_id]/assessments"
        empty={emptyList("assessment results")}
        columns={[
          { id: "date", label: "Date", part: "name" },
          { id: "type", label: "Assessment Type", part: "fact" },
          { id: "score", label: "Score", part: "fact", labelled: true },
          { id: "severity", label: "Severity / Risk", part: "fact" },
        ]}
        items={filteredResults.map((result) => {
          const severity = formatSeverityOrRisk(result)
          const capitalise =
            result.assessmentCode !== "ASQ" && result.assessmentCode !== "PSF"
          return {
            key: result.assessmentResultId,
            href: `/clients/${clientId}/results/${result.assessmentResultId}`,
            cells: {
              date: formatDate(result.assessmentDate),
              type: result.assessmentName,
              score: formatScore(result),
              severity:
                severity !== "—" && capitalise
                  ? severity.charAt(0).toUpperCase() + severity.slice(1)
                  : severity,
            },
          }
        })}
      />
    </div>
  )
}
